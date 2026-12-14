# soccerforchange.org redesign — design

## Intent
Full visual makeover of the live site (`index.html`, static) so it is more functional, easier on the eye, and stops looking AI-templated. Main job: get parents to register fast; secondary: donors and sponsors.

## Goals
- One scrolling homepage; anchor nav with shareable `#register`-style links (back button works).
- Next camp first: date, time, place, ages, Free, big Register (Google Form — kept, per owner).
- Real camp photos prominent, full-bleed rather than boxed in cards.
- Fix Summer 2025 gallery (`s1.jpg` vs `s1.JPG`), compress multi-MB photos, update footer year.

## Non-goals
- On-site registration or payments (Google Form + GiveButter stay).
- Touching the unused React app in `src/`.

## Anti-goals
- Template tells: emoji bullets, icon-in-a-tile grids, pill-everything, glowing gradients, dark hero + italic serif accent word.

## Approaches
1. **Rewrite `index.html` in place as one long scroll page (chosen).** Same hosting, no build step, keeps team's ability to edit HTML directly.
2. Revive the React/Vite app — rejected: adds a build step the team doesn't use today.
3. Restyle only (CSS on top of tab layout) — rejected: keeps the hidden-tab structure that hurts usability.

## Decided
Static HTML/CSS/vanilla JS; off-white paper background, field green + one bright accent, one sporty condensed display face + plain text face, square-ish edges. All existing content, links, Formspree contact form, GiveButter donate kept.

## Left to the builder
Exact type pairing, section order details, image sizes (aim ≤ ~300 KB per gallery image, thumbnails smaller).
