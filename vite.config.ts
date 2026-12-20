/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Ask before swapping versions: a silent reload would throw away the image being studied.
      registerType: 'prompt',
      manifest: {
        name: 'Palette Thief',
        short_name: 'Palette Thief',
        description:
          'Get the color story of any illustration, painting or film still: palette, values, temperature and harmony. Runs on your device; nothing is uploaded.',
        id: '/',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#161616',
        theme_color: '#161616',
        categories: ['design', 'graphics', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Installed on desktop Chrome/Edge: "Open with Palette Thief" for images.
        file_handlers: [
          {
            action: '/',
            accept: {
              'image/png': ['.png'],
              'image/jpeg': ['.jpg', '.jpeg'],
              'image/webp': ['.webp'],
              'image/avif': ['.avif'],
            },
          },
        ],
        launch_handler: { client_mode: 'focus-existing' },
      },
      workbox: {
        // Everything the app needs runs locally, so precache it all: app shell, worker, samples, icons.
        // Fonts: only the Latin subsets (the UI's only script); others are cached the first time they're used.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,txt}', 'assets/*-latin-{wght,400}-normal-*.woff2'],
        globIgnores: ['**/*-ext-*'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.endsWith('.woff2'),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 40 } },
          },
        ],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  worker: {
    // Module workers, so the analysis engine can use ES imports.
    format: 'es',
  },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
