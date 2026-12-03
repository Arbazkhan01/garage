import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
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

export default defineConfig(({ isSsrBuild }) => ({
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
        manualChunks: isSsrBuild
          ? undefined
          : {
              react: ['react', 'react-dom', 'react-router-dom'],
              motion: ['motion'],
            },
      },
    },
  },
}));
