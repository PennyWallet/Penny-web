/**
 * The PWA's Approver: core's pipeline awaits `ask()`, which opens <ApprovalSheet>; the user's answer resolves
 * it. One request at a time (the pipeline runs one payment per device).
 *
 * Roadmap: R5.06 · Req: PAY4
 */
import {
  formatUsdc,
  type ApprovalResult,
  type Approver,
  type AskReason,
  type PaymentRequest,
} from '@penny/core';
import { ApprovalSheet } from '@penny/ui';
import { useMemo, useState, type ReactNode } from 'react';

interface Pending {
  request: PaymentRequest;
  reason: AskReason;
  resolve(result: ApprovalResult): void;
}

export function useApprover(opts: { remainingLabel?: string } = {}): {
  approver: Approver;
  sheet: ReactNode;
} {
  const [pending, setPending] = useState<Pending | null>(null);
  const approver = useMemo<Approver>(
    () => ({
      ask: (request, decision) =>
        new Promise<ApprovalResult>((resolve) => {
          setPending({ request, reason: decision.reason, resolve });
        }),
    }),
    [],
  );
  const answer = (result: ApprovalResult) => {
    pending?.resolve(result);
    setPending(null);
  };
  const sheet =
    pending === null ? null : (
      <ApprovalSheet
        request={pending.request}
        reason={pending.reason}
        amountLabel={formatUsdc(pending.request.amount)}
        {...(opts.remainingLabel === undefined ? {} : { remainingLabel: opts.remainingLabel })}
        onApprove={(trustSite) => answer({ approved: true, trustSite })}
        onReject={() => answer({ approved: false })}
      />
    );
  return { approver, sheet };
}
