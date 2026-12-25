/**
 * Every payment made from this browser, newest first: site, path (no query string), amount, protocol, time,
 * status (including "paid, not delivered"), and an explorer link. "Clear history" removes finished payments
 * older than a day (the site budget counts the rest); payments in flight are kept to be reconciled (E18).
 *
 * Roadmap: R5.09 · Req: H1, H2, H3
 */
import { formatUsdc } from '@penny/core';
import { explorerTx, ReceiptRow, timeAgo } from '@penny/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApp } from '../app-context.js';
import { Loading, Notice, ReceiptSkeleton } from '../components/Feedback.js';
import { Page } from '../components/Page.js';
import { getPenny } from '../penny.js';

export function History() {
  const { config, platform } = useApp();
  const penny = getPenny(config, platform);
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const receipts = useQuery({
    queryKey: ['receipts', 'all'],
    queryFn: () => penny.receipts.list(),
  });
  const clear = useMutation({
    mutationFn: () => penny.receipts.clearHistory(),
    onSuccess: () => {
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: ['receipts'] });
    },
  });

  const now = Date.now();
  const list = receipts.data ?? [];
  return (
    <Page
      title="History"
      lead="Kept only on this device. Payments on Stellar are public: anyone can see a transaction on the explorer."
    >
      {receipts.isError && (
        <Notice tone="danger" role="alert">
          Penny couldn't read its history on this device.
        </Notice>
      )}
      {receipts.isPending && (
        <Loading label="Reading your history…">
          <div className="card px-5 sm:px-6">
            <ReceiptSkeleton rows={3} />
          </div>
        </Loading>
      )}
      {receipts.data !== undefined && list.length === 0 && (
        <div className="card p-5 sm:p-6">
          <p className="text-body text-ink">No payments yet.</p>
          <p className="mt-1 text-fine text-ink-3">
            Payments made from this browser show up here, newest first.
          </p>
        </div>
      )}
      {list.length > 0 && (
        <ul className="card ledger stagger px-5 sm:px-6" aria-label="Payments">
          {list.map((r) => (
            <ReceiptRow
              key={r.id}
              receipt={r}
              amountLabel={formatUsdc(r.amount)}
              explorerTxUrl={explorerTx}
              when={`${timeAgo(r.createdAt, now)} · ${r.protocol === 'x402' ? 'x402' : 'MPP'}`}
            />
          ))}
        </ul>
      )}
      {list.length > 0 &&
        (confirming ? (
          <div
            role="group"
            aria-label="Confirm clearing history"
            className="animate-swap space-y-3 rounded-control bg-danger-wash p-4"
          >
            <p className="text-body text-ink">
              Delete the finished payments from this device? This can't be undone. Payments from the
              last 24 hours stay, because each site's daily limit is counted from them, and so do
              payments still in progress.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => clear.mutate()}
                disabled={clear.isPending}
                className="btn btn-danger"
              >
                Clear history
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="btn btn-secondary"
              >
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <div className="-ml-2">
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="btn btn-quiet-danger text-fine"
            >
              Clear history…
            </button>
          </div>
        ))}
    </Page>
  );
}
