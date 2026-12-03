/**
 * Fills index.html placeholders (%SITE_NAME% etc.) and generates robots.txt + sitemap.xml
 * from site.config.ts, so garage details live in one place. No need to edit this file.
 */
import type { Plugin } from 'vite';
import { BRAND } from './src/config/brand';
import { SITEMAP_PATHS } from './src/config/seoRoutes';

const PRIVATE_PATHS = ['/app.html', '/admin', '/technician', '/dashboard', '/service/', '/login', '/register', '/forgot-password'];

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function jsonLd() {
  const sameAs = Object.values(BRAND.social).filter(Boolean);
  const data = {
    '@context': 'https://schema.org',
    '@type': 'AutoRepair',
    '@id': `${BRAND.siteUrl}/#business`,
    name: BRAND.name,
    url: `${BRAND.siteUrl}/`,
    logo: `${BRAND.siteUrl}/apple-touch-icon.png`,
    image: `${BRAND.siteUrl}/og-image.png`,
    description: BRAND.seoDescription,
    telephone: BRAND.phoneRaw,
    email: BRAND.email,
    priceRange: '₹₹',
    address: {
      '@type': 'PostalAddress',
      streetAddress: [BRAND.addressLine1, BRAND.area].filter(Boolean).join(', '),
      addressLocality: BRAND.city,
      addressRegion: BRAND.state,
      postalCode: BRAND.pincode,
      addressCountry: BRAND.countryCode,
    },
    areaServed: BRAND.serviceAreas,
    openingHoursSpecification: BRAND.hours.map((h) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: h.days,
      opens: h.open,
      closes: h.close,
    })),
    hasMap: BRAND.googleMapsUrl,
    ...(sameAs.length ? { sameAs } : {}),
  };
  // Escape "<" so a value can never close the <script> tag.
  return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}\n    </script>`;
}

const robotsTxt = () =>
  ['User-agent: *', 'Allow: /', ...PRIVATE_PATHS.map((p) => `Disallow: ${p}`), '', `Sitemap: ${BRAND.siteUrl}/sitemap.xml`, ''].join('\n');

const sitemapXml = () =>
  [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...SITEMAP_PATHS.map((p) => `  <url><loc>${esc(BRAND.siteUrl + p)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n');

export function siteConfigPlugin(): Plugin {
  const generated: Record<string, { type: string; body: () => string }> = {
    '/robots.txt': { type: 'text/plain', body: robotsTxt },
    '/sitemap.xml': { type: 'application/xml', body: sitemapXml },
  };

  let ssrBuild = false;

  return {
    name: 'site-config',
    configResolved(config) {
      ssrBuild = !!config.build.ssr;
    },
    transformIndexHtml(html) {
      const tokens: Record<string, string> = {
        SITE_NAME: BRAND.name,
        SITE_TITLE: `${BRAND.name} | Car Service & Repair in ${BRAND.locality}`,
        SITE_DESCRIPTION: BRAND.seoDescription,
        SITE_URL: BRAND.siteUrl,
        SITE_PHONE: BRAND.phoneDisplay,
        SITE_LOCALITY: BRAND.locality,
      };
      return html
        .replace(/%(SITE_[A-Z_]+)%/g, (m, key) => (key in tokens ? esc(tokens[key]) : m))
        .replace('<!--SITE_JSONLD-->', jsonLd());
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = req.url && generated[req.url.split('?')[0]];
        if (!file) return next();
        res.setHeader('Content-Type', `${file.type}; charset=utf-8`);
        res.end(file.body());
      });
    },
    generateBundle() {
      if (ssrBuild) return; // the prerender's server bundle doesn't need robots/sitemap
      for (const [path, file] of Object.entries(generated)) {
        this.emitFile({ type: 'asset', fileName: path.slice(1), source: file.body() });
      }
    },
  };
}
