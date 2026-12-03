/**
 * Public, indexable pages: one list shared by the router, the sitemap (vite.site-config-plugin.ts)
 * and the build-time prerender (scripts/prerender.mjs).
 *
 * Service pages come from SERVICES_DATA (src/data/automotiveData.ts) and area pages from
 * `serviceAreas` in site.config.ts, so adding a service or an area adds its page everywhere.
 * Pure data only: this file is also loaded by vite.config.ts in Node.
 */
import { BRAND } from './brand';
import { SERVICES_DATA } from '../data/automotiveData';

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const servicePath = (serviceId: string) => `/services/${serviceId}`;

export interface AreaPage {
  name: string;
  slug: string;
  path: string;
}

export const AREA_PAGES: AreaPage[] = BRAND.serviceAreas.map((name) => {
  const slug = slugify(name);
  return { name, slug, path: `/car-service/${slug}` };
});

export const findArea = (slug: string | undefined) => AREA_PAGES.find((a) => a.slug === slug);
export const findService = (id: string | undefined) => SERVICES_DATA.find((s) => s.id === id);

/** Pages rendered to static HTML at build time. They show without waiting for the login check. */
export const PRERENDER_PATHS: string[] = [
  '/',
  '/services',
  '/about',
  '/contact',
  ...SERVICES_DATA.map((s) => servicePath(s.id)),
  ...AREA_PAGES.map((a) => a.path),
];

/** Everything listed in sitemap.xml. */
export const SITEMAP_PATHS: string[] = [...PRERENDER_PATHS, '/book-service', '/track'];

const PRERENDERED = new Set(PRERENDER_PATHS);

export const isPrerenderedPath = (pathname: string) => PRERENDERED.has(pathname.replace(/\/$/, '') || '/');
