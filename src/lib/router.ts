/**
 * A tiny path router: seven fixed routes don't justify a dependency (none is on the allowlist).
 * Paths, not hashes, so `/pay?url=` links from merchants and `/approve#…` pairing links stay as documented.
 *
 * Roadmap: R5.01 · Design: ARCHITECTURE.md §8.1
 */
import { useSyncExternalStore } from 'react';

export const ROUTES = [
  '/',
  '/onboard',
  '/pay',
  '/approve',
  '/devices',
  '/history',
  '/settings',
] as const;
export type RoutePath = (typeof ROUTES)[number];

/** The route for a pathname, ignoring one trailing slash; undefined means "not found". */
export function matchRoute(pathname: string): RoutePath | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  return ROUTES.find((r) => r === path);
}

const NAV_EVENT = 'penny:navigate';

function subscribe(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange);
  window.addEventListener(NAV_EVENT, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(NAV_EVENT, onChange);
  };
}

/** Pathname + search + hash, so a change to any of them re-renders. */
function snapshot(): string {
  return window.location.pathname + window.location.search + window.location.hash;
}

export function useLocation(): URL {
  const href = useSyncExternalStore(subscribe, snapshot);
  return new URL(href, window.location.origin);
}

/** In-app navigation (same origin only). */
export function navigate(to: string): void {
  const url = new URL(to, window.location.origin);
  if (url.origin !== window.location.origin) throw new Error('navigate() is for in-app paths only');
  window.history.pushState(null, '', url.pathname + url.search + url.hash);
  window.dispatchEvent(new Event(NAV_EVENT));
}
