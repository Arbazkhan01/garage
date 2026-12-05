/**
 * Derives ready-to-use brand values (phone digits, full address, hours text, WhatsApp link...)
 * from site.config.ts. Pure functions only: this file is also imported by vite.config.ts
 * and the backend seed exporter, so it must not touch `import.meta.env` or the DOM.
 * Edit garage details in site.config.ts, not here.
 */
import { SITE_CONFIG, type SiteConfig } from '../../site.config';

const digits = (s: string) => s.replace(/\D/g, '');

/** "09:00" -> "9:00 AM" */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function buildBrand(cfg: SiteConfig) {
  const a = cfg.address;
  const whatsappNumber = digits(cfg.contact.whatsapp);
  const hours = cfg.hours.map((h) => ({
    ...h,
    time: `${formatTime(h.open)} – ${formatTime(h.close)}`,
  }));

  return {
    name: cfg.name,
    shortName: cfg.shortName,
    logoMain: cfg.logo.main,
    logoBadge: cfg.logo.badge,
    tagline: cfg.tagline,
    seoDescription: cfg.seoDescription,
    siteUrl: cfg.siteUrl.replace(/\/$/, ''),

    phoneDisplay: cfg.contact.phone,
    phoneRaw: `+${digits(cfg.contact.phone)}`,
    whatsappNumber,
    whatsappLink: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(cfg.contact.whatsappMessage)}`,
    email: cfg.contact.email,

    address: [a.line1, a.area, `${a.city}, ${a.state} ${a.pincode}`, a.country].filter(Boolean).join(', '),
    addressShort: [a.line1, a.area, `${a.city}, ${a.stateShort} ${a.pincode}`].filter(Boolean).join(', '),
    addressLine1: a.line1,
    area: a.area,
    city: a.city,
    state: a.state,
    pincode: a.pincode,
    countryCode: a.countryCode,
    /** "Baner-Balewadi, Pune" */
    locality: [a.area, a.city].filter(Boolean).join(', '),
    directionsHint: a.directionsHint,

    googleMapsUrl: cfg.map.link,
    mapEmbedUrl: cfg.map.embedUrl,

    /** Each row: { label, shortLabel, days, open, close, time: "9:00 AM – 8:00 PM" } */
    hours,
    /** Kept for older code: first two rows as "Label: time". */
    hoursWeekday: hours[0] ? `${hours[0].label}: ${hours[0].time}` : '',
    hoursWeekend: hours[1] ? `${hours[1].label}: ${hours[1].time}` : '',

    upiId: cfg.upiId,
    serviceAreas: cfg.serviceAreas,
    warranty: cfg.warranty,
    social: cfg.social,
  };
}

export type Brand = ReturnType<typeof buildBrand>;

export const BRAND: Brand = buildBrand(SITE_CONFIG);

/** WhatsApp link with a custom pre-filled message. */
export const whatsappLinkFor = (message: string) =>
  `https://wa.me/${BRAND.whatsappNumber}?text=${encodeURIComponent(message)}`;
