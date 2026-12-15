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

  // Team bios stay folded until someone taps "Read bio".
  const bio = await page.$('.people li p');
  check(bio && !(await bio.isVisible()), `${label}: team bios are shown before anyone asks for them`);
  const toggle = await page.$('.people li summary');
  check(toggle, `${label}: no "Read bio" control on team members`);
  if (toggle && bio) { await toggle.click(); check(await bio.isVisible(), `${label}: tapping "Read bio" does not show the bio`); await toggle.click(); }

  // Phones get a calmer layout: compact header button, smaller headings, no repeated date line.
  if (width < 700) {
    const sizes = await page.evaluate(() => ({
      cta: document.querySelector('.header-cta')?.getBoundingClientRect().height,
      h2: parseFloat(getComputedStyle(document.querySelector('#team h2')).fontSize),
      h1: parseFloat(getComputedStyle(document.querySelector('.hero h1')).fontSize),
      teamScreens: document.getElementById('team').getBoundingClientRect().height / innerHeight,
      whenShown: [...document.querySelectorAll('.camp dt')].some(d => d.textContent.trim() === 'When' && d.offsetParent !== null)
    }));
    check(sizes.cta && sizes.cta <= 40, `${label}: header button is ${sizes.cta}px tall (want 40px or less)`);
    check(sizes.h2 <= 36, `${label}: section headings are ${sizes.h2}px (want 36px or less)`);
    check(sizes.h1 <= 44, `${label}: hero heading is ${sizes.h1}px (want 44px or less)`);
    check(sizes.teamScreens <= 3, `${label}: team section is ${sizes.teamScreens.toFixed(1)} screens tall (want 3 or less)`);
    check(!sizes.whenShown, `${label}: camp "When" line repeats the date squares`);
  }

  // Sponsor HopeSpring is prominent: a strip right after the camp section, and a big logo in Sponsors.
  const sponsor = await page.evaluate(() => {
    const strip = document.querySelector('#camps + .sponsor-strip img[alt="HopeSpring Wellness"]');
    const big = document.querySelector('#sponsors img[alt="HopeSpring Wellness"]');
    return { strip: strip ? strip.getBoundingClientRect().height : 0, big: big ? big.getBoundingClientRect().width : 0 };
  });
  check(sponsor.strip >= 40, `${label}: no HopeSpring strip right after the camp section (logo ${sponsor.strip}px tall)`);
  check(sponsor.big >= Math.min(340, width * 0.75), `${label}: HopeSpring logo in Sponsors is only ${Math.round(sponsor.big)}px wide`);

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

  // Past camps: each camp's photos sit in a sideways strip you swipe through.
  const strips = await page.evaluate(() => [...document.querySelectorAll('#past .strip')].map(s => ({ n: s.querySelectorAll('img').length, scrolls: s.scrollWidth > s.clientWidth + 10 })));
  check(JSON.stringify(strips.map(s => s.n)) === '[8,9,6]', `${label}: past camp strips should hold 8, 9 and 6 photos, got ${JSON.stringify(strips.map(s => s.n))}`);
  check(strips.length === 3 && strips.every(s => s.scrolls), `${label}: past camp strips do not scroll sideways`);
  if (strips.length) {
    // Swipe the first strip so photo 3 lines up with the heading: counter follows, photo 3 is full size, others ease back.
    await page.evaluate(() => {
      const s = document.querySelector('#past .strip');
      s.scrollIntoView({ block: 'center' });
      s.scrollLeft = s.children[2].offsetLeft - parseFloat(getComputedStyle(s).paddingLeft);
    });
    await page.waitForTimeout(800);
    const readStrip = () => page.evaluate(() => {
      const camp = document.querySelector('#past .strip-camp');
      const imgs = [...camp.querySelectorAll('.strip img')];
      const scale = i => new DOMMatrix(getComputedStyle(imgs[i]).transform).a;
      return { count: camp.querySelector('.strip-count').textContent.trim(), centre: scale(2), side: scale(0) };
    });
    const st = await readStrip();
    check(st.count === '3 of 8', `${label}: strip counter should read "3 of 8" after swiping, got "${st.count}"`);
    check(st.centre > 0.98 && st.side < 0.96, `${label}: photo in focus should be full size and others smaller (centre ${st.centre.toFixed(3)}, side ${st.side.toFixed(3)})`);
    if (width >= 700) {
      await page.click('#past .strip-camp .strip-next');
      await page.waitForTimeout(1000);
      const after = await readStrip();
      check(after.count === '4 of 8', `${label}: next arrow should move strip to "4 of 8", got "${after.count}"`);
    }
    // Tapping a photo opens the big view at that photo.
    await page.click('#past .strip-camp .strip li:nth-child(3) button');
    await page.waitForTimeout(200);
    const big = await page.evaluate(() => document.getElementById('gallery').open && document.getElementById('galleryCount').textContent.trim());
    check(big === '3 of 8', `${label}: tapping photo 3 should open the big view at "3 of 8", got "${big}"`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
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
