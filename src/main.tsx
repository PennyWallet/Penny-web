/**
 * PWA entry: config check, browser platform, TanStack Query, router.
 *
 * Roadmap: R5.01
 */
import { TestnetBanner } from '@penny/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { AppContext } from './app-context.js';
import { loadConfig } from './config.js';
import './index.css';
import { getPenny } from './penny.js';
import { createBrowserPlatform } from './platform.js';

const root = document.getElementById('root');
if (root === null) throw new Error('index.html has no #root');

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
  // Payments cut off by a closed tab: look them up once, so they don't stay "Waiting" (FLOW.md §4.2). Reads only.
  getPenny(loaded.config, platform)
    .receipts.reconcile()
    .then((r) => (r.length > 0 ? queryClient.invalidateQueries({ queryKey: ['receipts'] }) : null))
    .catch(() => platform.logger.warn('could not reconcile earlier payments'));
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
