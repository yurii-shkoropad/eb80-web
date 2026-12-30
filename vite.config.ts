import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  // Relative paths, so the app works in any folder, such as user.github.io/repo/
  base: './',
  build: { chunkSizeWarningLimit: 1500 }, // MapLibre is about 1 MB
  plugins: [
    react(),
    // Makes the app installable and lets it open without internet
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      workbox: {
        // Keeps the parts of the map you have looked at, for places without internet
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\/(styles|planet$)/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'map-style' },
          },
          {
            urlPattern: /^https:\/\/tiles\.openfreemap\.org\//,
            handler: 'CacheFirst',
            options: { cacheName: 'map-tiles', expiration: { maxEntries: 2000, maxAgeSeconds: 30 * 24 * 3600 } },
          },
        ],
      },
      manifest: {
        name: 'LoRa range test',
        short_name: 'Range test',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' }],
      },
    }),
    // "npm run phone": https on the local network, because Chrome only allows
    // USB and location on secure pages
    mode === 'phone' && basicSsl(),
  ],
}))
