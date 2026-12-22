/**
 * Page frame: one heading per route (screen readers announce it), an optional lead line, and the body.
 * The page settles in on arrival (CSS only; off under reduced motion). Visual rules: docs/design.md.
 *
 * Roadmap: R5.01
 */
import type { ReactNode } from 'react';

export function Page({
  title,
  lead,
  display = false,
  children,
}: {
  title: string;
  /** One or two plain sentences under the title: what this screen is for. */
  lead?: ReactNode;
  /** A larger title for first-run screens (the welcome), where the page has one thing to say. */
  display?: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby="page-title" className="animate-page-in space-y-6">
      <header className={display ? 'space-y-4 pt-4 sm:pt-10' : 'space-y-2'}>
        <h1
          id="page-title"
          className={`font-display font-medium break-words text-ink ${
            display
              ? 'text-[2.5rem] leading-[1.05] tracking-[-0.025em] sm:text-[3.5rem]'
              : 'text-title'
          }`}
        >
          {title}
        </h1>
        {lead !== undefined && (
          <p
            className={`max-w-[34rem] text-ink-2 ${display ? 'text-lead sm:text-[1.1875rem] sm:leading-7' : 'text-body'}`}
          >
            {lead}
          </p>
        )}
      </header>
      {children}
    </section>
  );
}

/** Says plainly which roadmap task builds this screen, instead of pretending it works. */
export function NotBuiltYet({ task, what }: { task: string; what: string }) {
  return (
    <div className="rounded-card border border-dashed border-rule-strong px-5 py-5">
      <p className="text-body text-ink-2">{what}</p>
      <p className="mt-1 text-fine text-ink-3">
        This screen is not built yet (roadmap task <span className="font-mono">{task}</span>).
      </p>
    </div>
  );
}
