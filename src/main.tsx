/**
 * PWA entry: config check, browser platform, TanStack Query, router.
 *
 * Roadmap: R5.01
 */
import type { Receipt } from '@penny/core';
import { TestnetBanner } from '@penny/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { AppContext } from './app-context.js';
import { loadConfig } from './config.js';
import './index.css';
import { watchForUpdate } from './lib/app-update.js';
import { checkOnStartup } from './lib/startup-check.js';
import { getPenny } from './penny.js';
import { createBrowserPlatform } from './platform.js';

/** Signatures expire within 120 s, so a lost payment has a clear answer soon after. */
const RECHECK_EVERY_MS = 30_000;

const root = document.getElementById('root');
if (root === null) throw new Error('index.html has no #root');

watchForUpdate({
  worker: 'serviceWorker' in navigator ? navigator.serviceWorker : undefined,
  page: window,
  pathname: () => window.location.pathname,
  reload: () => window.location.reload(),
});

const loaded = loadConfig();
if (!loaded.ok) {
  // Never show values here, only which keys are wrong (parseConfig doesn't echo values).
  createRoot(root).render(
    <StrictMode>
      <TestnetBanner />
      <main className="mx-auto max-w-2xl p-6 text-ink">
        <h1 className="font-display text-title">Penny isn't configured</h1>
        <p className="mt-2 text-ink-2">Run `pnpm run setup` in the repo, then restart the PWA.</p>
        <pre className="mt-4 whitespace-pre-wrap notice text-fine text-danger">
          {loaded.message}
        </pre>
      </main>
    </StrictMode>,
  );
} else {
  // Chain reads are cheap to repeat but shouldn't hammer the public RPC.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: 10_000, retry: 1 } },
  });
  const platform = createBrowserPlatform();
  // Payments cut off by a closed tab or a site that never answered: look them up now, and again while recent
  // ones have no result, so they don't stay "Waiting" (FLOW.md §4.2). Reads only.
  const { receipts } = getPenny(loaded.config, platform);
  const lookUp = (check: () => Promise<Receipt[]>) =>
    check()
      .then((r) =>
        r.length > 0 ? queryClient.invalidateQueries({ queryKey: ['receipts'] }) : null,
      )
      .catch(() => platform.logger.warn('could not look up earlier payments'));
  // Another tab may be paying right now, so only a lone tab may fail payments that were never signed.
  void lookUp(() =>
    checkOnStartup(
      navigator.locks,
      () => receipts.reconcile(),
      () => receipts.recheck(),
    ),
  );
  setInterval(() => void lookUp(() => receipts.recheck()), RECHECK_EVERY_MS);
  createRoot(root).render(
    <StrictMode>
      <AppContext value={{ platform, config: loaded.config }}>
        <QueryClientProvider client={queryClient}>
          <App />
        </QueryClientProvider>
      </AppContext>
    </StrictMode>,
  );
}
