/**
 * Presentation-only pieces the screens share: loading placeholders, boxed messages, the success tick and the
 * two step indicators (the onboarding ruler and the payment progress ledger). No data, no behaviour.
 * Motion is CSS only and collapses under prefers-reduced-motion. Visual rules: docs/design.md.
 *
 * Roadmap: R5.02
 */
import type { ReactNode } from 'react';

/** A loading region: screen readers hear `label` once; sighted users see the skeleton shapes. */
export function Loading({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

/** One placeholder block shaped like the text or figure it stands in for. */
export function Skeleton({ className }: { className: string }) {
  return <span className={`skeleton ${className}`} />;
}

const TONE = {
  danger: 'bg-danger-wash text-danger',
  caution: 'bg-caution-wash text-ink',
  positive: 'bg-positive-wash text-positive',
  neutral: 'bg-paper-sunk text-ink-2',
} as const;

/** A boxed message. Pass `role` explicitly: "alert" for errors, "status" for outcomes, "note" for warnings. */
export function Notice({
  tone,
  role,
  children,
  className,
}: {
  tone: keyof typeof TONE;
  role: 'alert' | 'status' | 'note';
  children: ReactNode;
  className?: string;
}) {
  return (
    <div role={role} className={`notice animate-swap ${TONE[tone]} ${className ?? ''}`}>
      {children}
    </div>
  );
}

/** The confirmation mark: a ring and a tick that draws itself once. */
export function Tick({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="10.25" />
      <path
        d="M7.5 12.5l3 3 6-6.5"
        pathLength={1}
        strokeWidth="1.9"
        className="animate-draw [stroke-dasharray:1]"
      />
    </svg>
  );
}

/**
 * The onboarding ruler: one segment per step, filled copper up to the current one, like the cap meter.
 * The sequence carries information (where you are, what's left), so steps are numbered.
 */
export function StepRuler({ steps, current }: { steps: readonly string[]; current: number }) {
  return (
    <ol
      aria-label={`Step ${current + 1} of ${steps.length}`}
      className="grid gap-3"
      style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}
    >
      {steps.map((step, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : 'next';
        return (
          <li
            key={step}
            aria-current={state === 'current' ? 'step' : undefined}
            className="min-w-0"
          >
            <span aria-hidden="true" className="block h-0.5 overflow-hidden bg-rule">
              <span
                className={`block h-full origin-left bg-accent transition-transform duration-(--duration-meter) ease-(--ease-out) ${
                  state === 'next' ? 'scale-x-0' : 'scale-x-100'
                }`}
              />
            </span>
            <span
              className={`mt-2.5 flex items-baseline gap-1.5 text-fine ${
                state === 'current'
                  ? 'font-semibold text-ink'
                  : state === 'done'
                    ? 'text-ink-2'
                    : 'text-ink-3'
              }`}
            >
              <span className="font-display text-body tabular-nums">{i + 1}</span>
              <span className="truncate">{step}</span>
              {state === 'done' && <span className="sr-only">(done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export type ProgressState = 'done' | 'current' | 'next' | 'skipped';

/** A short ledger of what Penny is doing, top to bottom. Marks change state; nothing spins or loops. */
export function ProgressLedger({
  label,
  items,
}: {
  label: string;
  items: readonly { text: string; state: ProgressState; detail?: string }[];
}) {
  return (
    <ol aria-label={label} className="ledger">
      {items.map((item) => (
        <li
          key={item.text}
          aria-current={item.state === 'current' ? 'step' : undefined}
          className="flex items-start gap-3 py-3"
        >
          <Mark state={item.state} />
          <span className="min-w-0 flex-1">
            <span
              className={`block text-body transition-colors duration-(--duration-quick) ease-(--ease-out) ${
                item.state === 'current'
                  ? 'font-semibold text-ink'
                  : item.state === 'done'
                    ? 'text-ink-2'
                    : 'text-ink-3'
              }`}
            >
              {item.text}
              {item.state === 'done' && <span className="sr-only"> (done)</span>}
              {item.state === 'skipped' && <span className="sr-only"> (not needed)</span>}
            </span>
            {item.detail !== undefined && item.state === 'current' && (
              <span key={item.detail} className="animate-swap block text-fine text-ink-3">
                {item.detail}
              </span>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Mark({ state }: { state: ProgressState }) {
  return (
    <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center">
      {state === 'done' ? (
        <svg
          viewBox="0 0 16 16"
          className="size-4 text-ink-2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3.5 8.5l3 3 6-7" pathLength={1} className="animate-draw [stroke-dasharray:1]" />
        </svg>
      ) : state === 'current' ? (
        <span className="animate-swap size-2.5 rotate-45 bg-accent" />
      ) : state === 'skipped' ? (
        <span className="h-px w-2.5 bg-rule-strong" />
      ) : (
        <span className="size-2 rotate-45 border border-rule-strong" />
      )}
    </span>
  );
}

/** Placeholder rows shaped like ReceiptRow. */
export function ReceiptSkeleton({ rows }: { rows: number }) {
  return (
    <div className="ledger">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-start justify-between gap-4 py-3.5">
          <div className="space-y-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-4 w-52" />
          </div>
          <div className="flex flex-col items-end gap-2">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-4 w-12" />
          </div>
        </div>
      ))}
    </div>
  );
}
