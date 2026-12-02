import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'NarsKaNa',
        short_name: 'NarsKaNa',
        description: 'Flashcards and quizzes for Filipino nursing reviewees.',
        start_url: '/',
        display: 'standalone',
        background_color: '#120f17',
        theme_color: '#120f17',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024, // PDF reader and OCR chunks
        // Supabase calls are not cached here; the app's offline data layer handles them.
        runtimeCaching: [],
      },
    }),
  ],
});
