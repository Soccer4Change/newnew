// Shared script for every page (index.html, about.html).
// Each part checks that its elements exist, so it is safe on any page.

// ============================================================
// Current camp. After this date the site says registration is
// closed and points people to the contact form instead.
// Update it when you announce the next camp.
// ============================================================
const CAMP_LAST_DAY = '2026-11-14';

const onHomepage = Boolean(document.getElementById('camps'));
const contactLink = onHomepage ? '#contact' : 'index.html#contact';

(function campStatus() {
  const lastDay = new Date(CAMP_LAST_DAY + 'T23:59:59');
  if (new Date() <= lastDay) return;
  const status = document.getElementById('campStatus');
  if (status) {
    status.textContent = 'This camp has ended';
    status.classList.add('ended');
    document.getElementById('campActions').innerHTML =
      '<a class="btn btn-cone" href="#contact" data-topic="Registering my child for a camp">Ask about the next camp</a>';
    document.getElementById('campNote').textContent =
      "Dates for our next camp are coming soon. Send us a message and we'll let you know when registration opens.";
  }
  document.querySelectorAll('.site-header .register-link').forEach(a => {
    a.textContent = 'Next camp';
    a.href = contactLink;
    a.removeAttribute('target');
    a.dataset.topic = 'Registering my child for a camp';
  });
})();

// Links that jump to the contact form with a topic already chosen.
document.addEventListener('click', e => {
  const link = e.target.closest('[data-topic]');
  const topic = document.getElementById('interest');
  if (link && topic) topic.value = link.dataset.topic;
});

const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

// Links like soccerforchange.org/#donate: the browser jumps before fonts and
// photos finish loading, which moves sections. Jump again once they have.
window.addEventListener('load', () => {
  const target = location.hash && document.getElementById(location.hash.slice(1));
  document.fonts.ready.then(() => {
    if (target) target.scrollIntoView({ block: 'start' });
    document.documentElement.classList.add('smooth');
  });
});

// ============================================================
// Phone menu
// ============================================================
const menuToggle = document.getElementById('menuToggle');
const siteNav = document.getElementById('siteNav');
if (menuToggle && siteNav) {
  const setMenu = open => {
    siteNav.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.textContent = open ? 'Close' : 'Menu';
  };
  menuToggle.addEventListener('click', () => setMenu(!siteNav.classList.contains('open')));
  siteNav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
}

// ============================================================
// Photo galleries
// To add photos: run scripts/make_web_images.py, then list the
// new files here by name (they live in public/images/web/).
// ============================================================
window.campGalleries = {
  midwinter2026: {
    title: 'Mid-Winter Break Camp 2026',
    date: 'February 16 to 20, 2026, Enatai Elementary',
    photos: ['midwinter2026', 'mw1', 'mw2', 'mw3', 'mw4', 'mw5', 'mw6', 'mw7'].map(n => `images/web/${n}.jpg`)
  },
  fall2025: {
    title: 'Fall 2025 Training Camp',
    date: 'Saturdays, October 4 to 25, 2025, Enatai Elementary',
    photos: ['fall2025', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'].map(n => `images/web/${n}.jpg`)
  },
  summer2025: {
    title: 'Summer 2025 Camp',
    date: 'August 2025',
    photos: ['summer2025', 's1', 's2', 's3', 's4', 's5'].map(n => `images/web/${n}.jpg`)
  }
};

// ============================================================
// Past camps: photo strips you swipe sideways
// The photo lined up with the heading is full size; the others ease back.
// Size and fade are worked out every frame from the scroll position, so the
// change follows your finger smoothly rather than switching photo by photo.
// ============================================================
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const smoothstep = d => d * d * (3 - 2 * d);

document.querySelectorAll('.strip-camp').forEach(camp => {
  const strip = camp.querySelector('.strip');
  const items = [...strip.children];
  const imgs = items.map(li => li.querySelector('img'));
  const prev = camp.querySelector('.strip-prev');
  const next = camp.querySelector('.strip-next');
  const count = camp.querySelector('.strip-count');
  if (!strip || !items.length) return;
  let current = -1, frame = 0, glide = 0;

  const edge = () => parseFloat(getComputedStyle(strip).paddingLeft) || 0;
  // Leave room after the last photo so it can line up with the heading too.
  const pad = () => {
    const last = items[items.length - 1];
    strip.style.paddingRight = Math.max(edge(), strip.clientWidth - edge() - last.offsetWidth) + 'px';
  };

  const render = () => {
    frame = 0;
    const focus = strip.getBoundingClientRect().left + edge();
    const gap = parseFloat(getComputedStyle(strip).columnGap) || 0;
    const shrink = reduceMotion.matches ? 0 : 0.08;
    let best = 0, bestDist = Infinity;
    items.forEach((li, i) => {
      const r = li.getBoundingClientRect();
      const dist = Math.abs(r.left - focus);
      if (dist < bestDist) { bestDist = dist; best = i; }
      const d = smoothstep(Math.min(1, dist / (r.width + gap)));
      imgs[i].style.transform = `scale(${1 - shrink * d})`;
      imgs[i].style.opacity = String(1 - 0.4 * d);
    });
    if (best !== current) {
      current = best;
      if (count) count.textContent = `${best + 1} of ${items.length}`;
      if (prev) prev.disabled = best === 0;
      if (next) next.disabled = best === items.length - 1;
    }
  };
  const queue = () => { if (!frame) frame = requestAnimationFrame(render); };

  // Arrow buttons glide to the next photo with a gentle ease in and out.
  const stopGlide = () => { if (glide) { cancelAnimationFrame(glide); glide = 0; strip.style.scrollSnapType = ''; } };
  const go = i => {
    const target = items[Math.max(0, Math.min(items.length - 1, i))];
    const to = Math.min(target.offsetLeft - edge(), strip.scrollWidth - strip.clientWidth);
    stopGlide();
    if (reduceMotion.matches) { strip.scrollLeft = to; return; }
    const from = strip.scrollLeft, start = performance.now();
    const duration = Math.min(900, 450 + Math.abs(to - from) * 0.4);
    strip.style.scrollSnapType = 'none';
    const step = now => {
      const t = Math.min(1, (now - start) / duration);
      strip.scrollLeft = from + (to - from) * easeInOut(t);
      if (t < 1) glide = requestAnimationFrame(step);
      else { glide = 0; strip.style.scrollSnapType = ''; }
    };
    glide = requestAnimationFrame(step);
  };
  if (prev) prev.addEventListener('click', () => go(current - 1));
  if (next) next.addEventListener('click', () => go(current + 1));
  ['pointerdown', 'wheel', 'touchstart'].forEach(type => strip.addEventListener(type, stopGlide, { passive: true }));

  strip.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', () => { pad(); queue(); });
  imgs.forEach(img => img.addEventListener('load', () => { pad(); queue(); }));
  pad();
  render();
});

const gallery = document.getElementById('gallery');
if (gallery) {
  const galleryImg = document.getElementById('galleryImg');
  const galleryThumbs = document.getElementById('galleryThumbs');
  let current = null, index = 0;

  const showPhoto = i => {
    const photos = current.photos;
    index = (i + photos.length) % photos.length;
    galleryImg.src = photos[index];
    galleryImg.alt = `${current.title}, photo ${index + 1} of ${photos.length}`;
    document.getElementById('galleryCount').textContent = `${index + 1} of ${photos.length}`;
    [...galleryThumbs.children].forEach((b, n) => b.setAttribute('aria-current', String(n === index)));
    galleryThumbs.children[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  const openGallery = (id, start = 0) => {
    current = window.campGalleries[id];
    if (!current) return;
    document.getElementById('galleryTitle').textContent = current.title;
    document.getElementById('galleryDate').textContent = current.date;
    galleryThumbs.innerHTML = '';
    current.photos.forEach((src, n) => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', `Show photo ${n + 1}`);
      b.innerHTML = `<img src="${src.replace('images/web/', 'images/web/thumbs/')}" alt="" />`;
      b.addEventListener('click', () => showPhoto(n));
      galleryThumbs.appendChild(b);
    });
    gallery.showModal();
    showPhoto(start);
  };

  document.querySelectorAll('[data-gallery]').forEach(b =>
    b.addEventListener('click', () => openGallery(b.dataset.gallery, Number(b.dataset.index) || 0)));
  document.getElementById('galleryClose').addEventListener('click', () => gallery.close());
  document.getElementById('galleryPrev').addEventListener('click', () => showPhoto(index - 1));
  document.getElementById('galleryNext').addEventListener('click', () => showPhoto(index + 1));
  gallery.addEventListener('click', e => { if (e.target === gallery) gallery.close(); });
  gallery.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); showPhoto(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); showPhoto(index - 1); }
  });
}

// ============================================================
// Contact form (sent through Formspree)
// ============================================================
const form = document.getElementById('contactForm');
if (form) {
  const formStatus = document.getElementById('formStatus');
  const say = (msg, kind) => { formStatus.textContent = msg; formStatus.className = kind; };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const first = form.firstName, email = form.email;
    first.setAttribute('aria-invalid', String(!first.value.trim()));
    email.setAttribute('aria-invalid', String(!email.validity.valid || !email.value.trim()));
    if (!first.value.trim()) { say('Add your first name so we know who to reply to.', 'error'); first.focus(); return; }
    if (!email.value.trim() || !email.validity.valid) { say('Add a valid email address so we can reply.', 'error'); email.focus(); return; }

    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    say('Sending...', '');
    try {
      const res = await fetch('https://formspree.io/f/xeedlrzn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          name: `${first.value.trim()} ${form.lastName.value.trim()}`.trim(),
          email: email.value.trim(),
          topic: form.interest.value,
          message: form.message.value
        })
      });
      if (!res.ok) throw new Error(res.status);
      form.reset();
      say("Message sent. We'll reply by email soon.", 'ok');
    } catch {
      say('Your message didn’t send. Please email contact@soccerforchange.org instead.', 'error');
    } finally {
      button.disabled = false;
    }
  });
}
