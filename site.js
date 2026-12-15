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

  const openGallery = id => {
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
    showPhoto(0);
  };

  document.querySelectorAll('[data-gallery]').forEach(b =>
    b.addEventListener('click', () => openGallery(b.dataset.gallery)));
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
