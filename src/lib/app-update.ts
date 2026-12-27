/**
 * Moves an open page to the new version of Penny. The service worker keeps the last version for offline use, so the
 * first page opened after an update is still the old one. That matters for pairing: an old page can drop what a
 * newer terminal asks for (R9.70).
 *
 * It reloads by itself only while nothing can be under way: the person hasn't touched the page, and it isn't /pay,
 * which can pay without a tap, so a reload there could pay twice. Otherwise the page offers a button.
 *
 * Roadmap: R9.70 · Design: FLOW.md §4.2
 */
import { useSyncExternalStore } from 'react';
import { matchRoute } from './router.js';

export interface UpdateEnv {
  /** `navigator.serviceWorker`; undefined where the browser has none. */
  worker: (EventTarget & { readonly controller: unknown }) | undefined;
  page: EventTarget;
  pathname(): string;
  reload(): void;
}

const TOUCHES = ['pointerdown', 'keydown', 'click'] as const;

let ready = false;
const listeners = new Set<() => void>();

/** Call once, before the app renders. `offer` runs when the page is old but shouldn't be reloaded by itself. */
export function watchForUpdate(env: UpdateEnv, offer: () => void = offerReload): void {
  const { worker } = env;
  if (worker === undefined) return;
  // Without one, this page came from the network, and the first worker taking over isn't an update.
  let hadWorker = worker.controller !== null;
  let touched = false;
  for (const type of TOUCHES)
    env.page.addEventListener(type, () => (touched = true), { capture: true, once: true });
  worker.addEventListener('controllerchange', () => {
    if (!hadWorker) {
      hadWorker = true;
      return;
    }
    if (touched || matchRoute(env.pathname()) === '/pay') offer();
    else env.reload();
  });
}

function offerReload(): void {
  ready = true;
  for (const l of listeners) l();
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** True once a newer version is ready and this page is still the old one. */
export const useUpdateReady = (): boolean => useSyncExternalStore(subscribe, () => ready);
