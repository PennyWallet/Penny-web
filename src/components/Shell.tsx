/**
 * App frame: testnet banner, header with navigation, and the current route.
 *
 * Roadmap: R5.01
 */
import { TestnetBanner } from '@penny/ui';
import type { ReactNode } from 'react';
import { useLocation } from '../lib/router.js';
import { Link } from './Link.js';

const NAV = [
  { href: '/', label: 'Wallet' },
  { href: '/history', label: 'History' },
  { href: '/devices', label: 'Devices' },
  { href: '/settings', label: 'Settings' },
] as const;

export function Shell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div className="min-h-dvh bg-stone-50 text-stone-800">
      <TestnetBanner />
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link href="/" className="text-lg font-bold tracking-tight text-orange-800">
            Penny
          </Link>
          <nav aria-label="Main">
            <ul className="flex gap-1 text-sm">
              {NAV.map((item) => {
                const current = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={current ? 'page' : undefined}
                      className={`rounded-md px-2.5 py-1.5 ${
                        current
                          ? 'bg-orange-100 font-medium text-orange-900'
                          : 'text-stone-600 hover:bg-stone-100'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-6">{children}</main>
    </div>
  );
}
