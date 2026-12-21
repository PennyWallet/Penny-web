/**
 * Page frame: one heading per route (screen readers announce it) and the body.
 *
 * Roadmap: R5.01
 */
import type { ReactNode } from 'react';

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-labelledby="page-title" className="space-y-4">
      <h1 id="page-title" className="text-2xl font-semibold tracking-tight text-stone-900">
        {title}
      </h1>
      {children}
    </section>
  );
}

/** Says plainly which roadmap task builds this screen, instead of pretending it works. */
export function NotBuiltYet({ task, what }: { task: string; what: string }) {
  return (
    <p className="rounded-lg border border-dashed border-stone-300 bg-white p-4 text-sm text-stone-600">
      {what} This screen is not built yet ({task}).
    </p>
  );
}
