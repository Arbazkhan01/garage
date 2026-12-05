import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { siteConfigPlugin } from './vite.site-config-plugin';

/**
 * Makes `npm run preview` route like the production server should (see "Deploying" in README.md):
 * /about -> dist/about/index.html (prerendered page), any other page URL -> dist/app.html (app shell).
 */
function prerenderedRoutesPreview(): Plugin {
  return {
    name: 'prerendered-routes-preview',
    configurePreviewServer(server) {
      const dist = path.resolve(__dirname, 'dist');
      server.middlewares.use((req, _res, next) => {
        const [pathname, query = ''] = (req.url || '/').split('?');
        if (path.extname(pathname)) return next(); // assets, robots.txt, sitemap.xml ...
        const page = path.join(dist, pathname, 'index.html');
        const target = fs.existsSync(page) ? path.posix.join(pathname, 'index.html') : '/app.html';
        if (fs.existsSync(path.join(dist, target))) req.url = target + (query ? `?${query}` : '');
        next();
      });
    },
  };
}

/** A production build without VITE_API_URL talks to http://127.0.0.1:8000, i.e. the visitor's own computer. */
function warnMissingApiUrl(command: string, mode: string, isSsrBuild?: boolean) {
  if (command !== 'build' || isSsrBuild) return;
  const env = loadEnv(mode, __dirname, 'VITE_');
  if (!env.VITE_API_URL || /127\.0\.0\.1|localhost/.test(env.VITE_API_URL)) {
    console.warn(
      [
        '',
        `!! VITE_API_URL is not set to your live API (now: ${env.VITE_API_URL || 'unset, defaults to http://127.0.0.1:8000'}).`,
        '!! Login, booking and the portals will not work on the live site. Set it in frontend/.env.production, e.g.',
        '!!   VITE_API_URL=https://api.your-domain.com',
        '',
      ].join('\n'),
    );
  }
}

export default defineConfig(({ isSsrBuild, command, mode }) => (warnMissingApiUrl(command, mode, isSsrBuild), {
  plugins: [react(), tailwindcss(), siteConfigPlugin(), prerenderedRoutesPreview()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Split rarely-changing libraries out so browsers can cache them between deploys.
        // (Not for the prerender's server bundle, where these libraries stay external.)
        // A function (not the { name: [packages] } form) so the packages these import internally
        // (react-dom/client, scheduler ...) land in the same chunk.
        // `motion` is deliberately NOT forced into one chunk: with <LazyMotion> only the small `m`
        // core loads up front and the animation features load later from src/motionFeatures.ts.
        manualChunks: isSsrBuild
          ? undefined
          : (id) => {
              if (/node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react';
            },
      },
    },
  },
}));
