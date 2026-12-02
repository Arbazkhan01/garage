/**
 * ============================================================================
 *  GARAGE SETTINGS - edit this one file to change your details everywhere
 * ============================================================================
 *
 *  Everything here shows up across the whole website: navbar, footer, contact
 *  page, booking confirmation, invoices/payment screen, page titles, Google
 *  (SEO) data, robots.txt and sitemap.xml.
 *
 *  After editing:
 *    - `npm run dev` picks up changes on reload.
 *    - For a production site run `npm run build` again.
 *    - If you changed `name`, `logo.main` or `tagline`, also regenerate the
 *      social share image + icons:  python scripts/make_brand_images.py
 *
 *  Only change the values on the right of the `:`. Keep the quotes.
 */

export const SITE_CONFIG = {
  /** Full garage name. Used in page titles, headings, footer, legal text. */
  name: 'Car On Mechanic',

  /** Short name used inside sentences, e.g. "Why drivers choose ___". */
  shortName: 'Car On',

  /** Logo text in the navbar/footer: big word + small orange badge next to it. */
  logo: {
    main: 'CAR ON',
    badge: 'MECHANIC',
  },

  /** One-line slogan shown under the logo in the footer. */
  tagline: 'Precision Service. Peak Performance.',

  /** Default description for Google search results and link previews (max ~160 characters). */
  seoDescription:
    'Car servicing, diagnostics, AC repair, denting-painting and detailing in Baner-Balewadi, Pune. Transparent pricing, genuine parts, pickup & drop.',

  /** Your live website address, without a trailing slash. Used for SEO, sitemap and share previews. */
  siteUrl: 'https://caronmechanic.com',

  contact: {
    /** Phone number exactly as you want it displayed. Calls use the digits from it. */
    phone: '+91 98765 43210',
    /** WhatsApp number with country code (spaces/+ are fine). */
    whatsapp: '+91 98765 43210',
    /** Pre-filled message when a visitor taps the WhatsApp button. */
    whatsappMessage: 'Hello, I would like to inquire about a service booking for my vehicle.',
    email: 'service@caronmechanic.com',
  },

  address: {
    /** Building / shop no. / street. */
    line1: '123 Automotive Avenue',
    /** Locality or area name, also used in text like "our Baner-Balewadi workshop". */
    area: 'Baner-Balewadi',
    city: 'Pune',
    state: 'Maharashtra',
    /** Short state code used in compact addresses. */
    stateShort: 'MH',
    pincode: '411045',
    country: 'India',
    /** Two-letter country code for Google (IN = India). */
    countryCode: 'IN',
    /** Optional helper line shown under the address on the map card. Leave '' to hide. */
    directionsHint: 'Dedicated customer parking available',
  },

  map: {
    /**
     * Link that opens your garage in Google Maps ("Get Directions" buttons).
     * Google Maps -> your garage -> Share -> "Send a link" -> copy.
     */
    link: 'https://maps.google.com/?q=Baner+Pune',
    /**
     * Embedded map on the home page contact section.
     * Google Maps -> your garage -> Share -> "Embed a map" -> copy ONLY the src="..." URL.
     * Leave '' to show the decorative map image instead.
     */
    embedUrl: '',
  },

  /** Opening hours. Add, remove or edit rows freely. Times use 24-hour HH:MM. */
  hours: [
    { label: 'Monday – Saturday', shortLabel: 'Mon – Sat', days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], open: '09:00', close: '20:00' },
    { label: 'Sunday', shortLabel: 'Sunday', days: ['Sunday'], open: '10:00', close: '16:00' },
  ],

  /** UPI ID shown on the payment screen and QR code. */
  upiId: 'caronmechanic@upi',

  /** Areas you serve; used for Google local search data. */
  serviceAreas: ['Baner', 'Balewadi', 'Aundh', 'Pashan', 'Wakad', 'Pune'],

  /** Social / listing links. Leave '' for any you don't have. */
  social: {
    googleBusiness: '',
    instagram: '',
    facebook: '',
    youtube: '',
  },
};

export type SiteConfig = typeof SITE_CONFIG;
