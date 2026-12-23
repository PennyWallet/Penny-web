/**
 * Which receipt /pay may show, and what it may claim. A free link creates no receipt, so an older payment to the
 * same site must never be shown as this visit's; and only a settled receipt is a plain "Paid" (H2).
 *
 * Roadmap: R5.06, R9.15 · Req: PAY10, H2
 */
import type { Receipt } from '@penny/core';

/** The newest receipt for this origin made at or after `since`; undefined when nothing was paid. */
export function receiptOfVisit(
  receipts: readonly Receipt[],
  visit: { origin: string; since: number },
): Receipt | undefined {
  return receipts
    .filter((r) => r.origin === visit.origin && r.createdAt >= visit.since)
    .reduce<Receipt | undefined>(
      (newest, r) => (newest === undefined || r.createdAt > newest.createdAt ? r : newest),
      undefined,
    );
}

export interface PaidHeadline {
  tone: 'positive' | 'caution';
  title: string;
  detail?: string;
}

export function paidHeadline(status: Receipt['status']): PaidHeadline {
  if (status === 'settled') return { tone: 'positive', title: 'Paid' };
  if (status === 'paid_not_delivered') {
    return {
      tone: 'caution',
      title: 'Paid, not delivered',
      detail: 'The site took the payment but answered with an error.',
    };
  }
  return {
    tone: 'caution',
    title: 'Payment sent',
    detail: "The site didn't confirm it. Check History before you pay again.",
  };
}
