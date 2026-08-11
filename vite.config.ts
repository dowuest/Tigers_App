import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves this app under https://dowuest.github.io/Tigers_App/
// base MUST match the repo name exactly or the service worker + assets 404 in production.
export default defineConfig({
  base: '/Tigers_App/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png'],
      manifest: {
        id: '/Tigers_App/',
        name: 'Tigers Ticket Tracker',
        short_name: 'Tigers Tickets',
        description: 'Saisonkarten-Aufteilung für Johnny, Domi und Ivana — SCL Tigers 2026/27',
        start_url: '/Tigers_App/',
        scope: '/Tigers_App/',
        display: 'standalone',
        background_color: '#0a0a0a',
        theme_color: '#facc15',
        lang: 'de-CH',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        // index.html als Fallback für JEDE Navigation (auch /einstellungen, /admin, ...) --
        // sonst würde die App bei Deep-Links/Reloads (z.B. per Push-Tap) offline oder mit
        // installiertem SW ins Leere laufen, weil es dafür keine echte Server-Datei gibt.
        // Offline-Verhalten übernimmt die App selbst (App-Shell lädt aus dem Precache,
        // Datenabrufe zeigen die vorhandenen Fehlerzustände statt eines Absturzes).
        navigateFallback: '/Tigers_App/index.html',
        importScripts: ['push-sw.js'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/functions/v1/'),
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  server: {
    port: 5173,
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
