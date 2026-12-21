/**
 * Vite config for the PWA. Port 5173 (PWA_ORIGIN).
 *
 * Config: .env.example (tracked, public testnet values) overridden by the hub .env written by
 * `pnpm run setup`, overridden by process env (`pnpm demo --env`). Only public keys are injected
 * (src/lib/public-env.ts), so no secret from the same file can reach the bundle.
 *
 * Roadmap: R5.01, R5.11 · Status: add vite-plugin-pwa in R5.11.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { publicEnv } from './src/lib/public-env.js';

const hub = (file: string): string => fileURLToPath(new URL(`../../${file}`, import.meta.url));
const readEnvFile = (file: string): Record<string, string | undefined> =>
  existsSync(hub(file)) ? parseEnv(readFileSync(hub(file), 'utf8')) : {};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
  define: {
    __PENNY_PUBLIC_ENV__: JSON.stringify(
      publicEnv(readEnvFile('.env.example'), readEnvFile('.env'), process.env),
    ),
  },
});
