/**
 * Vite config for the PWA. Port 5173 (PWA_ORIGIN).
 *
 * Config: .env.example (tracked, public testnet values) overridden by the hub .env written by
 * `pnpm run setup`, overridden by process env (`pnpm demo --env`). Only public keys are injected
 * (packages/core/src/config/public-env.ts), so no secret from the same file can reach the bundle.
 *
 * Installable PWA (R5.11): manifest and a service worker that precaches only this app's own built files.
 * Chain, merchant and relayer calls are cross-origin and never cached.
 *
 * Roadmap: R5.01, R5.11
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { publicEnv } from '../../packages/core/src/config/public-env.js';

const hub = (file: string): string => fileURLToPath(new URL(`../../${file}`, import.meta.url));
const readEnvFile = (file: string): Record<string, string | undefined> =>
  existsSync(hub(file)) ? parseEnv(readFileSync(hub(file), 'utf8')) : {};

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['penny-mark.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Penny · testnet wallet',
        short_name: 'Penny',
        description: 'A wallet for paying HTTP 402 requests on Stellar testnet, with a passkey.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#0e1311',
        theme_color: '#0e1311',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        // Paid content and API paths are never answered from the app shell.
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  server: { port: 5173, strictPort: true },
  define: {
    __PENNY_PUBLIC_ENV__: JSON.stringify(
      publicEnv(readEnvFile('.env.example'), readEnvFile('.env'), process.env),
    ),
  },
});
