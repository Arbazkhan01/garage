# Website UX Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the public site easier to read and tap on phones, shorter on mobile, visually separated by section, locally relevant in its photos, and give it an opening offer plus a Google review button.

**Architecture:** Edits to existing public components and `src/index.css`; new photos go through `images-src/` -> `npm run images`; owner-editable offer copy lives in `src/data/automotiveData.ts`. Tests are Playwright e2e tests in `frontend/e2e/test_public_site.py` against the production build.

**Tech Stack:** React 19, Tailwind v4, Vite 6, pytest + Playwright, Pillow.

**Spec:** `docs/superpowers/specs/2026-12-05-website-ux-polish-design.md`

## Global Constraints

- English everywhere in product text (CLAUDE.md).
- Same palette: background `#0b0b0c`, accent `#ff5500`, white text. No palette change.
- No change to gallery / before-after / testimonial / stats copy; no new claims or reviews written by Claude.
- Prerendered pages must render the same on server and client (no `window` during render; viewport logic in CSS or `useEffect`).
- Animations only via `import { m as motion } from 'motion/react'`.
- No git commit / push without the owner's explicit yes (CLAUDE.md); "Commit" steps below become "ask the owner".
- Run `npm run build` before `npm run test:e2e`.

## Review Focus

1. Text inside horizontally scrolling chip rows (service filter, gallery filter) still at least 12px and 44px tall.
2. Gallery "See more" on phone must not hide items on desktop, and switching the filter must reset to 4 items on phone.
3. Prerender hydration: gallery limit done with CSS (`max-sm:hidden` on items 5+) plus state, so server and client HTML match.
4. Review button when both `social.googleBusiness` and `map.link` are empty: hidden, not a dead link.
5. Compact 2-column service cards at 320 px width: titles wrap, "Book" button still 44 px, no sideways scroll.

---

### Task 1: Readable text and tap targets

**Files:**
- Modify: public components with `text-[9px]`/`text-[10px]`/`text-[11px]`: `Hero.tsx`, `StatsStrip.tsx`, `ServicesSection.tsx`, `PriceListSection.tsx`, `AboutSection.tsx`, `WhyChooseUs.tsx`, `ProcessTimeline.tsx`, `BeforeAfterSlider.tsx`, `GallerySection.tsx`, `TestimonialsSection.tsx`, `ContactSection.tsx`, `Footer.tsx`, `Navbar.tsx`, `LoginPage.tsx`, `booking/QuickBookingForm.tsx`, `booking/BookingPerks.tsx`, `ContactPage.tsx`, `seo/*`
- Modify: `src/index.css` (desktop body copy size)
- Test: `e2e/test_public_site.py`

- [ ] **Step 1: Write failing tests**
  - `test_no_text_below_12px(phone, desktop, base_url)`: on `/`, `/services`, `/contact`, `/login`, every visible leaf element with text has computed `font-size >= 12`.
  - `test_tap_targets_on_phone(phone, base_url)`: on `/`, `/contact`, `/login`, every visible `a, button, select, input` except the skip link (`.sr-only`/1x1) has height >= 44 or is an inline link inside a `<p>`.
- [ ] **Step 2:** `npm run build && npx pytest e2e -k "12px or tap_targets"` -> FAIL (87 tiny elements, 74 small targets today).
- [ ] **Step 3: Implement**: `text-[9|10|11px]` -> `text-xs`; small links/buttons get `min-h-11 inline-flex items-center` (chips `py-2.5`, footer links `py-2`, "Details" links `min-h-11`); in `index.css` set `body { font-size: 15px }` from `lg` up (via `@media (min-width:1024px)`); card description `text-xs` paragraphs on the home page become `text-sm`.
- [ ] **Step 4:** rebuild and rerun -> PASS; whole `npm run test:e2e` still PASS.
- [ ] **Step 5:** ask owner before committing.

### Task 2: Shorter mobile home page

**Files:**
- Modify: `src/components/ServicesSection.tsx` (card grid + card markup), `src/components/GallerySection.tsx`
- Test: `e2e/test_public_site.py`

**Interfaces:** Gallery keeps `GALLERY_PROJECTS` and its filter unchanged.

- [ ] **Step 1: Write failing tests**
  - `test_phone_home_is_short(phone, base_url)`: `document.body.scrollHeight < 16000` at 375 px (22 484 today).
  - `test_gallery_see_more_on_phone(phone, base_url)`: in `#our-work`, 4 visible project cards and a "See more" button; after click, all `GALLERY_PROJECTS` count (6) visible; choosing another filter shows at most 4 again.
  - `test_gallery_shows_all_on_desktop(desktop, base_url)`: 6 visible cards, no "See more" button visible.
- [ ] **Step 2:** run -> FAIL.
- [ ] **Step 3: Implement**: services grid `grid-cols-2 gap-3` below `sm`, image height `h-28` on phone, hide the bullet list below `sm`, title `text-base`; gallery `showAll` state (reset on filter change), items index >= 4 get `max-sm:hidden` unless `showAll`, button `sm:hidden`; trim mobile section padding `py-16 lg:py-36` across home sections.
- [ ] **Step 4:** rerun -> PASS, plus `test_no_horizontal_scroll_on_phone` at 320 px added as a case.
- [ ] **Step 5:** ask owner before committing.

### Task 3: Section contrast, accent discipline, no ISO line

**Files:**
- Modify: section wrappers listed in the spec's home order (`App.tsx` `HomePage`), `Footer.tsx:51-54`
- Test: `e2e/test_public_site.py`

- [ ] **Step 1: Write failing tests**
  - `test_footer_has_no_iso_claim(desktop, base_url)`: page text on `/` does not contain `ISO 9001`.
  - `test_home_sections_alternate(desktop, base_url)`: for consecutive top-level `<section>`s under `main` on `/`, computed background colours differ for each neighbour pair.
- [ ] **Step 2:** run -> FAIL.
- [ ] **Step 3: Implement**: two shades only, `bg-[#0b0b0c]` and `bg-[#131316]`, alternating in home order Services, Prices, About, Team, WhyChooseUs, Process, BeforeAfter, Gallery, Testimonials, SpecialOffer, Booking, Contact (Team stays alternate-correct when hidden is acceptable); remove the ISO badge block; eyebrow labels (`.eyebrow`) switch from orange to `text-neutral-400` with the orange line kept.
- [ ] **Step 4:** rerun -> PASS.
- [ ] **Step 5:** ask owner before committing.

### Task 4: Local photos

**Files:**
- Replace: `images-src/hero.jpg`, `images-src/service-*.jpg` (8), `images-src/gallery-6.jpg` (About section), `images-src/gallery-1.jpg` (offer banner, also gallery item 1)
- Create: `images-src/CREDITS.md`
- Regenerate: `public/images/*`, `src/data/imageManifest.json` via `npm run images`

- [ ] **Step 1:** Find Unsplash/Pexels photos (free licence) of: Indian-market hatchback/SUV (Swift, Creta, Nexon, i20, City) in or near a workshop; mechanic under bonnet; brake disc; AC vents/gauge; wheel alignment machine; OBD scanner; car battery; foam wash/detailing. Landscape, >= 1600 px wide.
- [ ] **Step 2:** download each to its `images-src/` name; record photographer + URL + licence in `CREDITS.md`.
- [ ] **Step 3:** `npm run images` -> manifest updated, no errors.
- [ ] **Step 4:** `npm run build`, screenshot `/` at 375 and 1440 px; check every replaced slot shows its subject and the hero text stays readable.
- [ ] **Step 5:** ask owner before committing.

### Task 5: Opening offer and Google review button

**Files:**
- Modify: `src/data/automotiveData.ts` (add `OPENING_OFFER`), `src/components/SpecialOffer.tsx`, `src/components/TestimonialsSection.tsx`
- Test: `e2e/test_public_site.py`

**Interfaces:**
- Produces: `export const OPENING_OFFER: { badge: string; title: string; text: string } | null` in `automotiveData.ts`. `null` brings back the current generic banner.

- [ ] **Step 1: Write failing tests**
  - `test_opening_offer_shown(desktop, base_url)`: `/` contains text `20% off labour on your first service`.
  - `test_review_button_links_to_google(desktop, base_url)`: `#reviews` has a link named `Review us on Google` whose `href` equals `site.config.ts` `social.googleBusiness`, or `map.link` when that is empty; it opens in a new tab (`target=_blank`, `rel` includes `noopener`).
- [ ] **Step 2:** run -> FAIL.
- [ ] **Step 3: Implement**: `OPENING_OFFER = { badge: 'Opening offer', title: '20% off labour on your first service', text: 'New in Kesnand Gaon - Wagholi. Book online or call us and mention the offer. Valid on your first visit.' }`; `SpecialOffer` shows badge as eyebrow, title as h2 and text as paragraph when set; review link `href = BRAND_INFO.social.googleBusiness || BRAND_INFO.googleMapsUrl`, rendered only when non-empty.
- [ ] **Step 4:** rerun -> PASS.
- [ ] **Step 5:** ask owner before committing.

### Task 6: Final verification

- [ ] `npm run lint` -> no errors.
- [ ] `npm run build && npm run test:e2e` -> all PASS.
- [ ] Re-run the 375 / 768 / 1440 audit script: no sideways scroll, tiny-text 0, mobile home height < 16 000 px; look at the screenshots.
