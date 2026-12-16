import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages үшін: VITE_BASE=/kitap52/ ; Cloudflare Pages үшін: VITE_BASE=/
const base = process.env.VITE_BASE || './'

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'logo.svg'],
      manifest: {
        name: 'KITAP 52 — Болашақтың SMART кітапханасы',
        short_name: 'KITAP 52',
        description: '№52 Б.Аралбаев атындағы орта мектептің SMART кітапханасы',
        lang: 'kk',
        theme_color: '#0b1f4d',
        background_color: '#071533',
        display: 'standalone',
        start_url: '.',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
        // Электронды формуляр мен оның API-і SPA-дан бөлек жұмыс істейді
        globIgnores: ['formulyar/**'],
        navigateFallbackDenylist: [/\/formulyar(\/|$)/, /\/api\//],
        runtimeCaching: [
          {
            // Бұрын ашылған кітап файлдары мен мұқабалар офлайн қолжетімді
            urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/'),
            handler: 'CacheFirst',
            options: { cacheName: 'kitap52-files', expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 60 } },
          },
        ],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 3000 },
})
