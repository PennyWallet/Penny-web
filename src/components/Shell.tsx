/**
 * App frame: testnet banner, letterhead header, navigation, and the current route.
 * Wide screens get the nav in the header; phones get a bottom tab bar within thumb reach (safe-area aware).
 * Visual rules: docs/design.md.
 *
 * Roadmap: R5.01
 */
import { TestnetBanner } from '@penny/ui';
import type { ReactNode } from 'react';
import { useUpdateReady } from '../lib/app-update.js';
import { matchRoute, useLocation } from '../lib/router.js';
import { Notice } from './Feedback.js';
import { Link } from './Link.js';

type IconName = 'wallet' | 'history' | 'devices' | 'settings';

const NAV: readonly { href: string; label: string; icon: IconName }[] = [
  { href: '/', label: 'Wallet', icon: 'wallet' },
  { href: '/history', label: 'History', icon: 'history' },
  { href: '/devices', label: 'Devices', icon: 'devices' },
  { href: '/settings', label: 'Settings', icon: 'settings' },
];

export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  // Not on /pay: reloading a payment page can pay again.
  const offerUpdate = useUpdateReady() && matchRoute(pathname) !== '/pay';
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <TestnetBanner />
      <header className="border-b border-rule">
        <div className="mx-auto flex h-16 w-full max-w-2xl items-center justify-between gap-4 px-5">
          <Link
            href="/"
            aria-label="Penny, wallet home"
            className="-mx-1 flex items-center gap-2.5 rounded-control px-1 py-2 text-ink no-underline"
          >
            <Mark />
            <span className="font-display text-[1.375rem] leading-none font-semibold tracking-[-0.01em]">
              Penny
            </span>
          </Link>
          <nav aria-label="Main" className="hidden sm:block">
            <ul className="flex items-center gap-1">
              {NAV.map((item) => {
                const current = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={current ? 'page' : undefined}
                      className={`group relative flex h-11 items-center rounded-control px-3 text-body no-underline transition-colors duration-(--duration-quick) ease-(--ease-out) ${
                        current ? 'font-semibold text-ink' : 'text-ink-2 hover:text-ink'
                      }`}
                    >
                      {item.label}
                      <span
                        aria-hidden="true"
                        className={`absolute inset-x-3 bottom-1.5 h-0.5 origin-left rounded-pill bg-accent transition-transform duration-(--duration-settle) ease-(--ease-out) ${
                          current ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-35'
                        }`}
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-16">
        {offerUpdate && (
          <Notice tone="caution" role="status" className="mb-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>This page is from an older version of Penny. Reload it before you go on.</p>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => window.location.reload()}
              >
                Reload
              </button>
            </div>
          </Notice>
        )}
        {children}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-paper-raised/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm sm:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {NAV.map((item) => {
            const current = pathname === item.href;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={current ? 'page' : undefined}
                  className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium tracking-[0.02em] no-underline transition-colors duration-(--duration-quick) ease-(--ease-out) ${
                    current ? 'text-accent' : 'text-ink-3 active:text-ink'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`absolute top-0 h-0.5 w-8 rounded-pill bg-accent transition-transform duration-(--duration-settle) ease-(--ease-out) ${
                      current ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                  <Icon name={item.icon} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/** The mark: a mint coin with a struck rim and a P (night ledger, D27). Hand-drawn geometry, no font dependency. */
function Mark() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true" className="shrink-0">
      <circle cx="16" cy="16" r="15" fill="var(--color-accent)" />
      <circle
        cx="16"
        cy="16"
        r="12.25"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeOpacity="0.45"
        strokeWidth="0.75"
      />
      <path
        d="M13 23V9.5h3.75a4 4 0 0 1 0 8H13"
        fill="none"
        stroke="var(--color-on-accent)"
        strokeWidth="2.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Tab icons, drawn on a 24 grid with one 1.6 stroke so they read as a set. */
function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    wallet: (
      <>
        <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" />
        <rect x="4" y="8" width="16" height="11" rx="2" />
        <path d="M16 13.5h1.5" />
      </>
    ),
    history: (
      <>
        <path d="M7 4h10v16l-2-1.25L13 20l-2-1.25L9 20l-2-1.25V4Z" />
        <path d="M10 9h4M10 12.5h4" />
      </>
    ),
    devices: (
      <>
        <rect x="3" y="5" width="13" height="10" rx="1.5" />
        <path d="M7 19h5" />
        <rect x="16" y="9" width="5" height="10" rx="1.25" />
      </>
    ),
    settings: (
      <>
        <path d="M5 7h9M18 7h1M5 17h1M10 17h9" />
        <circle cx="16" cy="7" r="2" />
        <circle cx="8" cy="17" r="2" />
      </>
    ),
  };
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
