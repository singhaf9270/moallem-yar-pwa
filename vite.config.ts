import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      // Updates are downloaded in the background but activated only after user confirmation.
      registerType: 'prompt',
      injectRegister: false, // Registration is managed by the React update component.
      includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: 'معلم‌یار | جعبه‌ابزار هوشمند معلمان',
        short_name: 'معلم‌یار',
        description: 'جعبه‌ابزار همه‌کاره، کاملاً آفلاین و ماژولار برای کلاس حضوری، خانه و تدریس مجازی',
        theme_color: '#2563eb',
        background_color: '#f8fafc',
        display: 'standalone',
        orientation: 'any',
        dir: 'rtl',
        lang: 'fa',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        // Bundle assets locally so the installed app can reopen without a network connection.
        globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,jpg,jpeg,gif,woff,woff2}'],
        cleanupOutdatedCaches: true,
        clientsClaim: false,
        skipWaiting: false
      }
    })
  ]
});
