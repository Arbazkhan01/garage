/**
 * Server entry used only at build time by scripts/prerender.mjs to turn the public pages into static
 * HTML (better SEO and a faster first paint). Not part of the browser bundle.
 */
import { StrictMode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { StaticRouter } from 'react-router';
import App from './App';

export { PRERENDER_PATHS } from './config/seoRoutes';
export { resolveMeta, pageJsonLd, SITE_URL } from './components/RouteMeta';
export { HERO_IMAGE, HERO_SIZES, responsiveImage } from './config/images';

const tree = (url: string) => (
  <StrictMode>
    <StaticRouter location={url}>
      <App />
    </StaticRouter>
  </StrictMode>
);

async function toHtml(url: string): Promise<string> {
  // Without this, React moves large Suspense content out of place behind inline scripts (streaming
  // format); a static page should have its content inline.
  const { prelude } = await prerenderToNodeStream(tree(url), { progressiveChunkSize: Number.MAX_SAFE_INTEGER });
  const chunks: Buffer[] = [];
  for await (const chunk of prelude) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * Renders one route to plain HTML. The first pass loads the route's React.lazy page so the second
 * renders it inline instead of the "Loading..." fallback.
 */
export async function render(url: string): Promise<string> {
  await toHtml(url);
  const html = await toHtml(url);
  if (html.includes('<template id="B:')) throw new Error(`${url} still suspended after the warm-up render`);
  return html;
}
