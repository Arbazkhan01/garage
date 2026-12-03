/**
 * Build step 3 of 3 (see "build" in package.json): writes static HTML for every public page.
 *
 *   1. vite build                       -> dist/ (the browser app)
 *   2. vite build --ssr ...             -> dist-server/entry-server.js (renders the app in Node)
 *   3. node scripts/prerender.mjs       -> dist/<page>/index.html for each path in PRERENDER_PATHS
 *
 * Each page gets its real content plus its own <title>, description, canonical and social tags, so search
 * engines and link previews see the page without running JavaScript. In the browser React then attaches to
 * that HTML (hydrateRoot in src/main.tsx).
 *
 * dist/app.html is the empty app shell. Your web server must serve it for every OTHER path
 * (/admin, /dashboard, /service/<id> ...); see "Deploying" in README.md.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const serverDir = path.join(root, 'dist-server');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function setAttr(html, selector, attr, value) {
  const re = new RegExp(`(<${selector}[^>]*?\\s${attr}=")[^"]*(")`);
  if (!re.test(html)) throw new Error(`index.html is missing <${selector}>; update scripts/prerender.mjs`);
  return html.replace(re, `$1${esc(value)}$2`);
}

const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!template.includes('<div id="root"></div>')) throw new Error('dist/index.html has no empty <div id="root"></div>');
fs.writeFileSync(path.join(dist, 'app.html'), template);

const ssr = await import(pathToFileURL(path.join(serverDir, 'entry-server.js')).href);

let count = 0;
for (const route of ssr.PRERENDER_PATHS) {
  const meta = ssr.resolveMeta(route);
  const url = `${ssr.SITE_URL}${route}`;
  let html = template.replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`);
  html = setAttr(html, 'meta name="description"', 'content', meta.description);
  html = setAttr(html, 'meta name="robots"', 'content', meta.noindex ? 'noindex, nofollow' : 'index, follow');
  html = setAttr(html, 'meta property="og:title"', 'content', meta.title);
  html = setAttr(html, 'meta property="og:description"', 'content', meta.description);
  html = setAttr(html, 'meta property="og:url"', 'content', url);
  html = setAttr(html, 'meta name="twitter:title"', 'content', meta.title);
  html = setAttr(html, 'meta name="twitter:description"', 'content', meta.description);
  html = setAttr(html, 'link rel="canonical"', 'href', url);

  let body = await ssr.render(route);

  // React puts <link rel="preload"> tags for above-the-fold images at the start of its output. They belong
  // in <head>: the browser finds them sooner, and they stay out of the markup React hydrates.
  const head = [];
  const leading = body.match(/^(?:<link [^>]*>)+/);
  if (leading) {
    body = body.slice(leading[0].length);
    head.push(...leading[0].match(/<link [^>]*>/g));
  }
  if (route === '/') {
    // The hero photo is the largest thing on screen: fetch it first, at high priority.
    const img = ssr.responsiveImage(ssr.HERO_IMAGE, ssr.HERO_SIZES);
    const i = head.findIndex((l) => l.includes('/images/hero-'));
    if (i >= 0) head.splice(i, 1);
    head.unshift(
      `<link rel="preload" as="image" href="${img.src}" imagesrcset="${img.srcSet}" imagesizes="${img.sizes}" fetchpriority="high">`,
    );
  }
  const ld = ssr.pageJsonLd(route);
  // Escape "<" so a value can never close the <script> tag.
  if (ld) head.push(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  if (head.length) html = html.replace('</head>', () => `    ${head.join('\n    ')}\n  </head>`);

  html = html.replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);

  const out = route === '/' ? path.join(dist, 'index.html') : path.join(dist, route.slice(1), 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
  count++;
  console.log(`prerendered ${route.padEnd(34)} ${(Buffer.byteLength(body) / 1024).toFixed(1)} KB`);
}

fs.rmSync(serverDir, { recursive: true, force: true });
console.log(`\n${count} pages prerendered. dist/app.html is the shell for all other routes.`);
