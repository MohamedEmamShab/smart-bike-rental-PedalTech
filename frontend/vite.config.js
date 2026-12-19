import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  // Without the API address every request would fail in a confusing way, so stop here instead.
  const env = loadEnv(mode, process.cwd());
  if (mode !== 'test' && !env.VITE_API_URL) {
    throw new Error('Missing VITE_API_URL: copy frontend/.env.example to frontend/.env');
  }

  return {
    plugins: [
      react(),
      // PWA: the manifest (name, icons, colours) and the service worker. The service worker only
      // exists in the built app: test it with npm run build and npm run preview, not npm run dev.
      VitePWA({
        registerType: 'autoUpdate', // a new version replaces the old one by itself
        manifest: {
          name: 'Smart Bike Rental',
          short_name: 'SmartBike',
          description: 'Find, unlock and return PedalTech bikes on campus.',
          start_url: '/',
          display: 'standalone',
          theme_color: '#B8812A',
          background_color: '#F7F5F0',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Precache: the app's own files (offline.html included)
          globPatterns: ['**/*.{html,js,css,svg,png}'],
          // Our own pages open from the saved index.html, also offline
          navigateFallback: '/index.html',
          navigateFallbackAllowlist: [
            /^\/$/,
            /^\/(login|register|stations|bikes|unlock|ride|history|profile|report|admin)(\/|$)/,
          ],
          // These rules only apply to GET, so POST and PATCH (unlock, end ride, reports) are never saved.
          runtimeCaching: [
            {
              // API data: network first, saved copy if that fails.
              // Not /bikes/:id/location: an old position would be misleading.
              // The cache name must start with "api-": logging out deletes those caches.
              urlPattern: ({ url }) =>
                /\/api\/(stations|bikes|users\/me|users\/me\/stats|rentals\/history)$/.test(url.pathname),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'api-data',
                networkTimeoutSeconds: 5,
                cacheableResponse: { statuses: [200] },
              },
            },
            {
              // Map tiles: saved copy first, refreshed in the background
              urlPattern: ({ url }) => url.hostname.endsWith('tile.openstreetmap.org'),
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'map-tiles',
                expiration: { maxEntries: 200, maxAgeSeconds: 7 * 24 * 60 * 60 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              // Any other page that can't be loaded: the offline page
              urlPattern: ({ request }) => request.mode === 'navigate',
              handler: 'NetworkOnly',
              options: { precacheFallback: { fallbackURL: '/offline.html' } },
            },
          ],
        },
      }),
    ],
    // Vitest (npm test)
    test: {
      environment: 'jsdom',
      globals: true, // lets Testing Library clean up the page after each test
      include: ['tests/**/*.test.{js,jsx}'],
      env: { VITE_API_URL: 'http://api.test/api' },
    },
  };
});
