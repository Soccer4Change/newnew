// Browser checks for index.html.
// Run from the repo root:  npm run build && node tests/check_site.js
// Checks the built site in dist/ (what Amplify publishes). To check the source
// folder instead:  SITE_ROOT=<folder> node tests/check_site.js
// Starts a local server, loads the page at desktop and phone widths, and fails loudly.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', process.env.SITE_ROOT || 'dist');
const TYPES = { '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ics': 'text/calendar' };
const SECTIONS = ['camps', 'about', 'team', 'past', 'donate', 'sponsors', 'contact'];

// Case-sensitive static server, like the real host.
function serve() {
  return new Promise(resolve => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(req.url.split('?')[0].split('#')[0]);
      const file = path.join(ROOT, rel === '/' ? 'index.html' : rel);
      const dir = path.dirname(file);
      const exists = fs.existsSync(dir) && fs.readdirSync(dir).includes(path.basename(file));
      if (!file.startsWith(ROOT) || !exists || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, () => resolve(server));
  });
}

const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); };

async function runAt(browser, base, width, label) {
  const page = await browser.newPage({ viewport: { width, height: width < 700 ? 740 : 860 } });
  const errors = [];
  const badRequests = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) badRequests.push(r.url()); });

  await page.goto(base + '/', { waitUntil: 'networkidle' });

  // The first screen must offer the main next step (Register, or "Next camp" once a camp ends).
  const ctaVisible = await page.evaluate(() => [...document.querySelectorAll('a.btn-cone')].some(a => {
    const r = a.getBoundingClientRect();
    return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight && getComputedStyle(a).visibility !== 'hidden';
  }));
  check(ctaVisible, `${label}: no orange Register/next-step button on the first screen`);

  // Orange buttons need readable text (WCAG AA 4.5:1 for normal-size text).
  const contrasts = await page.evaluate(() => {
    const lum = c => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    return [...document.querySelectorAll('.btn-cone')].map(a => { const s = getComputedStyle(a); const [l1, l2] = [lum(s.color), lum(s.backgroundColor)].sort((p, q) => q - p); return (l1 + 0.05) / (l2 + 0.05); });
  });
  check(contrasts.length > 0 && contrasts.every(c => c >= 4.5), `${label}: orange button text contrast too low (${contrasts.map(c => c.toFixed(2)).join(', ')})`);

  // Load every lazy image by scrolling the whole page.
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); } });
  await page.waitForLoadState('networkidle');

  for (const id of SECTIONS) check(await page.$('#' + id), `${label}: missing section #${id}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, `${label}: page scrolls sideways by ${overflow}px`);
  const broken = await page.evaluate(() => [...document.images].filter(i => i.getAttribute('src') && i.complete && i.naturalWidth === 0).map(i => i.src));
  check(broken.length === 0, `${label}: broken images ${broken.join(', ')}`);

  // Every local file the page links to (like the calendar download) must be served.
  const localLinks = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')).filter(h => !/^(https?:|mailto:|tel:|#)/.test(h)))]);
  for (const href of localLinks) {
    const status = await page.evaluate(u => fetch(u).then(r => r.status), href);
    check(status === 200, `${label}: link ${href} returns ${status}`);
  }

  // Every gallery photo listed in the page must exist on disk (case-sensitive).
  const galleryPhotos = await page.evaluate(() => (window.campGalleries ? Object.values(window.campGalleries).flatMap(c => c.photos) : []));
  check(galleryPhotos.length > 0, `${label}: no gallery photos defined`);
  for (const p of galleryPhotos) {
    for (const f of [p, p.replace('images/web/', 'images/web/thumbs/')]) {
      const dir = path.join(ROOT, path.dirname(f));
      check(fs.existsSync(dir) && fs.readdirSync(dir).includes(path.basename(f)), `${label}: gallery file missing ${f}`);
    }
  }

  // Phone: menu button opens the nav.
  if (width < 700) {
    const toggle = await page.$('#menuToggle');
    check(toggle, `${label}: no menu button`);
    if (toggle) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await toggle.click();
      check(await page.isVisible('#siteNav a[href="#team"]'), `${label}: menu does not open`);
      await toggle.click();
    }
  }

  // Gallery: keyboard open, arrow, Escape.
  const opener = await page.$('[data-gallery]');
  check(opener, `${label}: no gallery button`);
  if (opener) {
    await opener.focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    check(await page.isVisible('#gallery'), `${label}: gallery does not open with Enter`);
    const first = await page.getAttribute('#galleryImg', 'src');
    await page.keyboard.press('ArrowRight');
    const second = await page.getAttribute('#galleryImg', 'src');
    check(first && second && first !== second, `${label}: ArrowRight does not change photo`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    check(!(await page.isVisible('#gallery')), `${label}: Escape does not close gallery`);
  }

  // Contact form: empty submit must not send and must show an error.
  let posted = false;
  await page.route('https://formspree.io/**', r => { posted = true; r.fulfill({ status: 200, body: '{}' }); });
  const submit = await page.$('#contactForm button[type="submit"]');
  check(submit, `${label}: no contact form submit button`);
  if (submit) {
    await submit.click();
    await page.waitForTimeout(200);
    check(!posted, `${label}: empty contact form was sent`);
    const status = (await page.textContent('#formStatus').catch(() => '')) || '';
    check(status.trim().length > 0, `${label}: no error shown for empty contact form`);
  }

  check(errors.length === 0, `${label}: console errors ${errors.join(' | ')}`);
  check(badRequests.length === 0, `${label}: failed requests ${badRequests.join(', ')}`);
  await page.close();
}

// The About page: loads cleanly, has the shared header and footer, and links back home.
async function aboutPage(browser, base, width, label) {
  const page = await browser.newPage({ viewport: { width, height: width < 700 ? 740 : 860 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const res = await page.goto(base + '/about.html', { waitUntil: 'networkidle' });
  check(res && res.status() === 200, `${label}: about.html returns ${res && res.status()}`);
  if (res && res.status() === 200) {
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); } });
    await page.waitForLoadState('networkidle');
    check(await page.$('h1'), `${label}: about page has no main heading`);
    check(await page.$('.site-header') && await page.$('footer'), `${label}: about page is missing the shared header or footer`);
    check(await page.$('.site-header a[href^="index.html"], .site-header a[href="./"], .site-header a[href="/"]'), `${label}: about page header has no link back to the homepage`);
    const broken = await page.evaluate(() => [...document.images].filter(i => i.getAttribute('src') && i.complete && i.naturalWidth === 0).map(i => i.getAttribute('src')));
    check(broken.length === 0, `${label}: about page broken images ${broken.join(', ')}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 0, `${label}: about page scrolls sideways by ${overflow}px`);
    if (width < 700) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.click('#menuToggle').catch(() => {});
      check(await page.isVisible('#siteNav a[href*="#team"]'), `${label}: about page menu does not open`);
    }
    check(errors.length === 0, `${label}: about page console errors ${errors.join(' | ')}`);
  }
  // The homepage links to the About page.
  await page.goto(base + '/', { waitUntil: 'networkidle' });
  check(await page.$('#about a[href="about.html"]'), `${label}: homepage About section has no link to about.html`);
  await page.close();
}

async function deepLinks(browser, base, width, height, label) {
  const page = await browser.newPage({ viewport: { width, height } });
  const links = [['about', 'about'], ['donate', 'donate'], ['register', 'camps'], ['donations', 'donate'], ['team', 'team'], ['sponsors', 'sponsors'], ['contact', 'contact']];
  for (const [hash, target] of links) {
    await page.goto('about:blank');  // fresh load, like a visitor following a link
    await page.goto(`${base}/#${hash}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);  // let fonts and images settle
    // The section's heading must be on screen and not hidden under the sticky header.
    const pos = await page.evaluate(id => {
      const h = document.querySelector(`#${id} h1, #${id} h2`);
      const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
      return h ? { top: h.getBoundingClientRect().top, header, vh: innerHeight } : null;
    }, target);
    check(pos && pos.top >= pos.header - 1 && pos.top < pos.vh, `${label}: deep link #${hash} does not show the #${target} heading (heading at ${pos && Math.round(pos.top)}px, header ends ${pos && Math.round(pos.header)}px)`);
  }
  await page.close();
}

(async () => {
  const server = await serve();
  const base = `http://localhost:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    await runAt(browser, base, 1366, 'desktop');
    await runAt(browser, base, 375, 'phone');
    await aboutPage(browser, base, 1366, 'desktop');
    await aboutPage(browser, base, 375, 'phone');
    await deepLinks(browser, base, 1366, 860, 'desktop');
    await deepLinks(browser, base, 375, 740, 'phone');
  } finally {
    await browser.close();
    server.close();
  }
  if (failures.length) { console.log('FAIL\n- ' + failures.join('\n- ')); process.exit(1); }
  console.log('PASS: all site checks');
})();
