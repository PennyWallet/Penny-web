/**
 * Browser Platform: Dexie store, WebCrypto KeyStore (non-extractable Ed25519), window.open, fetch.
 *
 * Roadmap: R5.01
 */
import { createDexieKeyStore, createDexieStore, PennyDb, type Platform } from '@penny/core';

/** One database per origin. Penny keeps history only on this device (no backend, D6). */
export const DB_NAME = 'penny';

export function createBrowserPlatform(db: PennyDb = new PennyDb(DB_NAME)): Platform {
  return {
    store: createDexieStore(db),
    keyStore: createDexieKeyStore(db),
    // Messages only: core never passes keys, signatures or full URLs to the logger.
    logger: {
      info: (msg, data) => console.info(`[penny] ${msg}`, data ?? ''),
      warn: (msg, data) => console.warn(`[penny] ${msg}`, data ?? ''),
      error: (msg, data) => console.error(`[penny] ${msg}`, data ?? ''),
    },
    now: () => Date.now(),
    openUrl: (url) => {
      window.open(url, '_blank', 'noopener,noreferrer');
    },
    fetch: (input, init) => window.fetch(input, init),
    // Tabs share one database: Web Locks lets one at a time check a site's limits and record a payment.
    exclusive: (name, work) => navigator.locks.request(name, work),
  };
}
