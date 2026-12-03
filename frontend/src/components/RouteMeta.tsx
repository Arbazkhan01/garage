import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

import { BRAND_INFO } from '../data/automotiveData';
import { findArea, findService } from '../config/seoRoutes';

// Everything below is built from site.config.ts (name, area, city, hours, website URL).
const N = BRAND_INFO.name;
const AREA = BRAND_INFO.area;
const CITY = BRAND_INFO.city;
const LOCALITY = BRAND_INFO.locality;
const HOURS_TEXT = BRAND_INFO.hours.map((h) => `${h.label} ${h.time}`).join(', ');

export const SITE_URL = BRAND_INFO.siteUrl;

export interface PageMeta {
  title: string;
  description: string;
  noindex?: boolean;
}

const DEFAULT_META: PageMeta = {
  title: `${N} | Car Service & Repair in ${LOCALITY}`,
  description: BRAND_INFO.seoDescription,
};

// Exact-path metadata for public pages. Private portals are matched by prefix below.
const PAGE_META: Record<string, PageMeta> = {
  '/': DEFAULT_META,
  '/services': {
    title: `Car Services & Prices in ${CITY} | Periodic Service, AC, Repairs | ${N}`,
    description: `Periodic car service, AC repair, brakes, suspension, denting-painting and detailing in ${CITY} with upfront pricing and genuine OEM parts.`,
  },
  '/about': {
    title: `About ${N} | Trusted Car Workshop in ${LOCALITY}`,
    description: `Meet the ${N} team: certified technicians, modern diagnostic equipment and a transparent service process for every car in ${CITY}.`,
  },
  '/contact': {
    title: `Contact ${N} | Car Garage in ${LOCALITY}`,
    description: `Call, WhatsApp or visit ${N} in ${AREA}, ${CITY}. Open ${HOURS_TEXT}.`,
  },
  '/book-service': {
    title: `Book a Car Service Online in ${CITY} | ${N}`,
    description: `Pick your car, choose a service package and get an instant itemised quote. Pickup & drop options across ${CITY}.`,
  },
  '/track': {
    title: `Track Your Car Service | ${N}`,
    description: `Check the live status of your car service at ${N} with your booking ID.`,
  },
  '/login': { title: `Login | ${N}`, description: DEFAULT_META.description, noindex: true },
  '/register': { title: `Create Account | ${N}`, description: DEFAULT_META.description, noindex: true },
  '/forgot-password': { title: `Reset Password | ${N}`, description: DEFAULT_META.description, noindex: true },
  '/set-password': { title: `Set Password | ${N}`, description: DEFAULT_META.description, noindex: true },
};

const PRIVATE_PREFIXES: [string, string][] = [
  ['/dashboard', 'My Dashboard'],
  ['/admin', 'Admin Panel'],
  ['/technician', 'Technician Portal'],
  ['/driver', 'Driver Portal'],
  ['/service/', 'Service Status'],
];

/** Title/description/noindex for a path. Also used by the build-time prerender (scripts/prerender.mjs). */
export function resolveMeta(pathname: string): PageMeta {
  const exact = PAGE_META[pathname.replace(/\/$/, '') || '/'];
  if (exact) return exact;
  const service = pathname.startsWith('/services/') ? findService(pathname.split('/')[2]) : undefined;
  if (service) {
    return {
      title: `${service.title} in ${CITY} | ${service.priceEstimate} | ${N}`,
      description: `${service.shortDesc} ${service.priceEstimate}, typically ${service.duration}. Itemised quote before work starts at ${N}, ${LOCALITY}.`,
    };
  }
  const area = pathname.startsWith('/car-service/') ? findArea(pathname.split('/')[2]) : undefined;
  if (area) {
    const place = area.name === CITY ? CITY : `${area.name}, ${CITY}`;
    return {
      title: `Car Service & Repair in ${place} | ${N}`,
      description: `Car servicing, diagnostics, AC, brakes and detailing for ${area.name} car owners at ${N}, ${LOCALITY}. Book online, pickup & drop available.`,
    };
  }
  const priv = PRIVATE_PREFIXES.find(([prefix]) => pathname.startsWith(prefix));
  if (priv) return { title: `${priv[1]} | ${N}`, description: DEFAULT_META.description, noindex: true };
  return DEFAULT_META;
}

/** Extra structured data for a page (service and breadcrumb schema), or null. Used by the prerender. */
export function pageJsonLd(pathname: string): object | null {
  const service = pathname.startsWith('/services/') ? findService(pathname.split('/')[2]) : undefined;
  if (!service) return null;
  const url = `${SITE_URL}${pathname}`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        name: service.title,
        description: service.detailedDesc,
        url,
        serviceType: service.title,
        provider: { '@id': `${SITE_URL}/#business` },
        areaServed: BRAND_INFO.serviceAreas,
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
          { '@type': 'ListItem', position: 2, name: 'Services', item: `${SITE_URL}/services` },
          { '@type': 'ListItem', position: 3, name: service.title, item: url },
        ],
      },
    ],
  };
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.rel = 'canonical';
    document.head.appendChild(el);
  }
  el.href = href;
}

/** Updates the document title, description, canonical and social tags whenever the route changes. */
export function RouteMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = resolveMeta(pathname);
    const url = `${SITE_URL}${pathname === '/' ? '/' : pathname.replace(/\/$/, '')}`;

    document.title = meta.title;
    setMetaTag('name', 'description', meta.description);
    setMetaTag('name', 'robots', meta.noindex ? 'noindex, nofollow' : 'index, follow');
    setMetaTag('property', 'og:title', meta.title);
    setMetaTag('property', 'og:description', meta.description);
    setMetaTag('property', 'og:url', url);
    setMetaTag('name', 'twitter:title', meta.title);
    setMetaTag('name', 'twitter:description', meta.description);
    setCanonical(url);
  }, [pathname]);

  return null;
}
