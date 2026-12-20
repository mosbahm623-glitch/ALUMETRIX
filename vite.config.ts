import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'

// which build is running: its number (how many changes main has had) and the day it was built, shown at the bottom of the menu
// numbering started at v.12 on the build that was the 20th change on main; every change after it adds one
const FIRST_NUMBER = 12
const FIRST_NUMBER_AT_CHANGE = 20
const version = (() => {
  try {
    const changes = Number(execSync('git rev-list --count HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString())
    return String(changes - FIRST_NUMBER_AT_CHANGE + FIRST_NUMBER)
  } catch {
    return 'dev'
  }
})()

// https://vite.dev/config/
export default defineConfig({
  base: '/ALUMETRIX/',
  define: {
    'import.meta.env.VITE_APP_VERSION': JSON.stringify(version),
    'import.meta.env.VITE_APP_BUILT': JSON.stringify(new Date().toISOString().slice(0, 10)),
  },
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
        name: 'EGYsmart',
        short_name: 'EGYsmart',
        description: 'تسعير وإدارة مصانع الألوميتال',
        lang: 'ar',
        dir: 'rtl',
        start_url: '/ALUMETRIX/',
        scope: '/ALUMETRIX/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#143f4c',
        theme_color: '#143f4c',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
