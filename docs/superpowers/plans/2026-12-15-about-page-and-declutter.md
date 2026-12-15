# About page and phone declutter — plan

**Goal:** Homepage feels less crowded, especially on phones: long About text moves to its own page, bios collapse, phone header/headings shrink, camp block stops repeating itself.

**Approach (owner picked "B"):** a real second page `about.html` (not hidden sections), sharing one stylesheet `site.css` and one script `site.js`, both linked from each page. Vite builds both pages (`build.rollupOptions.input`).

## Constraints
- Owner's original wording stays verbatim (now split across index.html and about.html); team order unchanged.
- Old links keep working: `/#about` still lands on a (short) About section on the homepage.
- One place to change the camp end date (`CAMP_LAST_DAY` in site.js).

## Tasks
1. **Shared CSS/JS + about.html + build config.** Tests first: check_site builds `dist/about.html`, loads it at desktop/phone with no errors or broken images, nav works, homepage links to it; check_copy reads both pages.
2. **Homepage declutter.** Tests first: bios hidden until "Read bio" is tapped; homepage About is a short summary with a "Read our story" link. Then phone CSS: smaller header button/brand, smaller headings, drop the repeated "When" line, shorter hero photo. Verify with phone screenshots.
