/**
 * The PWA's public config, injected at build time by vite.config.ts (public keys only) and validated by
 * core's schema here, so a bad value fails loudly on load instead of during a payment.
 *
 * Roadmap: R5.01
 */
import { parseConfig, type PennyConfig } from '@penny/core';

declare const __PENNY_PUBLIC_ENV__: Record<string, string | undefined>;

export type ConfigResult = { ok: true; config: PennyConfig } | { ok: false; message: string };

export function loadConfig(): ConfigResult {
  try {
    return { ok: true, config: parseConfig(__PENNY_PUBLIC_ENV__) };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Invalid config' };
  }
}
