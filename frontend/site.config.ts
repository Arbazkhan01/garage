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
    'Car servicing, diagnostics, AC repair, denting-painting and detailing in Kesnand Gaon - Wagholi, Pune. Transparent pricing, genuine parts, pickup & drop.',

  /** Your live website address, without a trailing slash. Used for SEO, sitemap and share previews. */
  siteUrl: 'https://caronmechanic.com',

  contact: {
    /** Phone number exactly as you want it displayed. Calls use the digits from it. */
    phone: '+91 88099 47889',
    /** WhatsApp number with country code (spaces/+ are fine). */
    whatsapp: '+91 88099 47889',
    /** Pre-filled message when a visitor taps the WhatsApp button. */
    whatsappMessage: 'Hello, I would like to inquire about a service booking for my vehicle.',
    email: 'caronmechanic@gmail.com',
  },

  address: {
    /** Building / shop no. / street. */
    line1: 'Shop No. 1, Car On Mechanic, Near Balaji Furniture',
    /** Locality or area name, also used in text like "our Baner-Balewadi workshop". */
    area: 'Kesnand Gaon - Wagholi',
    city: 'Pune',
    state: 'Maharashtra',
    /** Short state code used in compact addresses. */
    stateShort: 'MH',
    pincode: '412207',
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
    link: 'https://www.google.com/maps/search/?api=1&query=18.560994,74.022960',
    /**
     * Embedded map on the home page contact section.
     * Google Maps -> your garage -> Share -> "Embed a map" -> copy ONLY the src="..." URL.
     * Leave '' to show the decorative map image instead.
     */
    embedUrl:
      'https://www.google.com/maps/embed?pb=!1m16!1m12!1m3!1d472.7861570139129!2d74.0229595747924!3d18.560993586493392!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!2m1!1sKesnand%20Gaon%20Theur%20Road%20Near%20Balaji%20Furniture%2C%20Kesnand%2C%20Wagholi!5e0!3m2!1sen!2sin!4v1796313356290!5m2!1sen!2sin',
  },

  /** Opening hours. Add, remove or edit rows freely. Times use 24-hour HH:MM. */
  hours: [
    { label: 'Monday – Saturday', shortLabel: 'Mon – Sat', days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], open: '09:00', close: '20:00' },
    { label: 'Sunday', shortLabel: 'Sunday', days: ['Sunday'], open: '10:00', close: '16:00' },
  ],

  /** Workshop warranty on repairs, shown on the home page, booking form and About page. */
  warranty: '6 months or 10,000 km',

  /** UPI ID shown on the payment screen and QR code. */
  // upiId: 'caronmechanic@upi',
  upiId: 'caronmechanic@ibl',

  /** Areas you serve; used for Google local search data. */
  serviceAreas: [
    'Kesnand',
    'Wagholi',
    'Kharadi',
    'Viman Nagar',
    'Hadapsar',
    'Lohegaon',
    'Chandan Nagar',
    'Lonikand',
    'Pune',
  ],

  /**
   * Website visitor statistics (Google Analytics 4). Free: analytics.google.com -> Admin ->
   * Data streams -> Web -> copy the "Measurement ID" (looks like G-XXXXXXXXXX).
   * Leave '' to turn analytics off. Only runs on the production build (npm run build), never in npm run dev.
   */
  analytics: {
    googleAnalyticsId: '',
  },

  /**
   * Social / listing links, shown as icons in the footer and on the Contact page (and given to Google).
   * googleBusiness: your Google Maps listing -> Share -> copy link (customers read and write reviews there).
   * Leave '' for any you don't have; the icon is then hidden.
   */
  social: {
    googleBusiness: '',
    instagram: '',
    facebook: '',
    youtube: '',
  },
};

export type SiteConfig = typeof SITE_CONFIG;
