import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import { dayAnalysisPlugin } from './server/vitePlugin.ts'
import { VitePWA } from 'vite-plugin-pwa'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  define: {
    'import.meta.env.MAPBOX_ACCESS_TOKEN': JSON.stringify(
      process.env.MAPBOX_ACCESS_TOKEN ?? loadEnv(mode, process.cwd(), '').MAPBOX_ACCESS_TOKEN ?? '',
    ),
  },
  plugins: [
    vue(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Tripper — мои путешествия',
        short_name: 'Tripper',
        description: 'Поездки, маршруты, любимые места и чек-листы',
        lang: 'ru',
        start_url: '/dashboard',
        scope: '/',
        display: 'standalone',
        theme_color: '#376b59',
        background_color: '#ffffff',
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        importScripts: ['/push.js'],
        globPatterns: ['**/*.{js,css,html,woff2,ttf,svg,png,jpg,webp}'],
        navigateFallbackDenylist: [/^\/(api|photos)\//],
        maximumFileSizeToCacheInBytes: 5000000,
      },
    }),
    dayAnalysisPlugin({ ...loadEnv(mode, process.cwd(), ''), ...process.env }),
    // vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}))
