# Website UX polish, local imagery and opening offer (short design)

## Intent
The garage is new. The public site must bring in the first customers: easy to read and tap on a phone, and it should feel local (everyday Indian cars, not only luxury imports). The owner keeps the current marketing content (gallery, reviews, stats) until real data arrives.

## Goals
- Readability: no text below 12px; body copy 15-16px on desktop.
- Tap targets of at least 44px for links and buttons on the public pages.
- A shorter mobile home page: compact 2-column service cards; the gallery shows 4 items on mobile with a "See more" button.
- Theme polish, same palette (black / orange / white): alternate section backgrounds so sections read apart, and orange only on buttons, prices and key highlights.
- Free-license (Unsplash / Pexels) photos of everyday Indian-market cars and workshop work for the hero, service cards, About section and offer banner.
- An opening offer in `SpecialOffer` and a "Review us on Google" button.
- Remove the "ISO 9001:2015 Certified Workshop" line from the footer (owner's decision).

## Non-goals
- No change to the existing gallery, before/after, testimonial and stats content (owner's decision).
- No new testimonials, certifications or other new claims written by Claude.
- No palette change; no changes to the portals (admin/customer/technician/driver).

## Approaches
1. **Polish in place + local stock photos + offer (picked).** Small edits to existing components and `index.css`; new photos go through the existing `images-src/` -> `npm run images` pipeline. Low risk, keeps prerendering intact.
2. Full redesign of the home page layout. Too big for a launch-stage site, and the current layout already tests well on responsiveness.
3. Light theme switch. Rejected: dark + orange suits a workshop brand and the owner wants to keep it.

## Decisions (Claude's calls)
- Offer text: "Opening offer: 20% off labour on your first service" plus "Free pickup in Kesnand and Wagholi" kept off unless already priced (pickup has a price in the catalogue, so it is not promised free). The owner can edit the text in one place.
- Review button links to `social.googleBusiness`, falling back to the Google Maps link from `site.config.ts`.
- Photos replace files under the same names where the subject fits, so no data changes are needed; credits are listed in `frontend/images-src/CREDITS.md`.

## Verification
`npm run lint`, `npm run build`, the e2e suite (`npm run test:e2e`), and a repeat of the 375 / 768 / 1440 px audit (no horizontal scroll, tiny-text count 0, small tap targets reduced).
