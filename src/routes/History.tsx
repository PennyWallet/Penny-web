/**
 * Every payment made from this browser, newest first: site, path (no query string), amount, protocol, time,
 * status (including "paid, not delivered"), and an explorer link. "Clear history" removes finished payments
 * only; payments still in flight are kept so they can be reconciled (E18).
 *
 * Roadmap: R5.09 · Req: H1, H2, H3
 */
import { formatUsdc } from '@penny/core';
import { ReceiptRow } from '@penny/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApp } from '../app-context.js';
import { Page } from '../components/Page.js';
import { explorerTx } from '../lib/explorer.js';
import { timeAgo } from '../lib/time.js';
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
    <Page title="History">
      <p className="text-sm text-stone-600">
        Kept only on this device. Payments on Stellar are public: anyone can see a transaction on
        the explorer.
      </p>
      {receipts.isError && (
        <p role="alert" className="text-red-800">
          Penny couldn't read its history on this device.
        </p>
      )}
      {receipts.data !== undefined && list.length === 0 && (
        <p className="text-stone-500">No payments yet.</p>
      )}
      {list.length > 0 && (
        <ul className="divide-y divide-stone-100" aria-label="Payments">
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
            className="flex flex-wrap items-center gap-3 text-sm"
          >
            <span>Delete the finished payments from this device? This can't be undone.</span>
            <button
              type="button"
              onClick={() => clear.mutate()}
              disabled={clear.isPending}
              className="rounded-lg bg-red-700 px-3 py-1.5 font-medium text-white"
            >
              Clear history
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="underline">
              Keep it
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="text-sm underline">
            Clear history
          </button>
        ))}
    </Page>
  );
}
