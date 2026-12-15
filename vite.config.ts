import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import { dayAnalysisPlugin } from './server/vitePlugin.ts'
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
    dayAnalysisPlugin({ ...loadEnv(mode, process.cwd(), ''), ...process.env }),
    // vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
}))
