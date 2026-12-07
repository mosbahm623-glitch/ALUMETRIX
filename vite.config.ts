import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: '/ALUMETRIX/',
  // the tests never reach a real server: placeholders keep them runnable without a local .env file
  test: {
    // the browser screen tests in e2e/ run with Playwright (npm run test:e2e), not here
    include: ['src/**/*.test.{ts,tsx}', 'scripts/*.test.mjs'],
    env: { VITE_SUPABASE_URL: 'https://example.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'test-key' },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.png'],
      manifest: {
        name: 'ALUMETRIX',
        short_name: 'ALUMETRIX',
        description: 'تسعير وإدارة مصانع الألوميتال',
        lang: 'ar',
        dir: 'rtl',
        start_url: '/ALUMETRIX/',
        scope: '/ALUMETRIX/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#1e2a33',
        theme_color: '#1e2a33',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
