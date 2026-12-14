# soccerforchange.org Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the tabbed `index.html` with a single scrolling page in a new, non-templated visual style, plus fixed and compressed photos.

**Architecture:** One static `index.html` with inline CSS and vanilla JS (same as today, no build step). Gallery photos re-encoded into `images/web/` (large) and `images/web/thumbs/` (small); originals untouched. A Playwright script in `tests/` checks the page in a real browser.

**Tech Stack:** HTML, CSS, vanilla JS, Google Fonts; Python Pillow for image compression; Playwright (pre-installed) for checks.

**Spec:** `docs/superpowers/specs/2026-12-14-site-redesign-design.md`

## Global Constraints
- Registration link stays `https://forms.gle/pk8982rqM5EmEnJG9`; sponsor form `https://forms.gle/ctvLYcwRpUgVyidY9`; donate `https://givebutter.com/soccerforchange`; contact form POSTs to `https://formspree.io/f/xeedlrzn`.
- All current copy facts kept verbatim: camp dates/time/place/ages, team names/roles/bios, grants and amounts, EIN 99-0417811, address, phone, email.
- No emoji, no icon-tile grids, no pill buttons, no dark-hero + italic-accent headline.
- Each gallery image ≤ 400 KB, each thumbnail ≤ 80 KB.

## Review Focus
1. Phone width (375px): nav collapses to a working menu; no horizontal scroll.
2. Deep link `/#donate` loads scrolled to that section; old links to `#register` still land on registration.
3. Every gallery photo loads (case-sensitive filenames) — no broken images.
4. Contact form with empty name/email shows an error instead of submitting.
5. Keyboard: gallery opens via Enter, Esc closes, arrows step through photos.

---

### Task 1: Compressed web photos
**Files:** Create `scripts/make_web_images.py`, output `images/web/*.jpg`, `images/web/thumbs/*.jpg`
- [ ] Script: for every `images/*.jpg|JPG` (EXIF-rotated), write lowercase-named `images/web/<name>.jpg` max 1800px long edge q=78, and `thumbs/<name>.jpg` max 600px q=72.
- [ ] Run it; verify `find images/web -size +400k` and `find images/web/thumbs -size +80k` print nothing.
- [ ] Commit.

### Task 2: New page
**Files:** Rewrite `index.html`; Test `tests/check_site.js`
- [ ] Write `tests/check_site.js` (Playwright): at 1366 and 375 widths asserts no console errors, no failed image requests, `scrollWidth <= innerWidth`, sections `#camps #about #team #past #donate #sponsors #contact` exist, `/#donate` scrolls donate into view, gallery opens/closes with Enter/Escape, empty contact submit shows error. Run — FAIL against old page.
- [ ] Rewrite `index.html`: sticky nav with anchor links + Register button; hero = full-bleed camp photo with next-camp facts and Register; about; team; past camps + gallery lightbox (thumbs → web images, arrow keys); donate + grants; sponsors; contact form; footer © 2026.
- [ ] Run check — PASS; screenshot desktop and phone and look at them.
- [ ] Commit and push.
