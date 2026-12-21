/**
 * Home: balance, address + QR, today's limit for this browser (with an "estimated" label when it comes from
 * local receipts), recent payments, and "Get test funds". New users are sent to onboarding.
 *
 * Roadmap: R5.05 · Req: W3, W4, L3
 */
import { formatUsdc, type DeviceKey, type WalletRecord } from '@penny/core';
import { CapMeter, Money, ReceiptRow } from '@penny/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { useState } from 'react';
import { useApp } from '../app-context.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { errorMessage } from '../lib/error-message.js';
import { explorerAccount, explorerTx } from '../lib/explorer.js';
import { claimTestFunds } from '../lib/faucet.js';
import { timeAgo } from '../lib/time.js';
import { getPenny } from '../penny.js';

const button =
  'rounded-lg bg-orange-700 px-4 py-2 font-medium text-white hover:bg-orange-800 disabled:opacity-60';
const card = 'rounded-xl border border-stone-200 bg-white p-4';

export function Home() {
  const { platform } = useApp();
  const wallet = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await platform.store.wallet.get()) ?? null,
  });

  if (wallet.isPending) return <Page title="Wallet">{null}</Page>;
  if (wallet.isError) {
    return (
      <Page title="Wallet">
        <p role="alert" className="text-red-700">
          Penny couldn't open its storage on this device.
        </p>
      </Page>
    );
  }
  if (wallet.data === null) {
    return (
      <Page title="Welcome to Penny">
        <p>
          Pay for articles, files and APIs with test USDC, within limits you set and the chain
          enforces.
        </p>
        <Link href="/onboard" className={`inline-block ${button}`}>
          Create a wallet
        </Link>
      </Page>
    );
  }
  return <WalletHome wallet={wallet.data} />;
}

function WalletHome({ wallet }: { wallet: WalletRecord }) {
  const { config, platform } = useApp();
  const penny = getPenny(config, platform);
  const queryClient = useQueryClient();

  const balance = useQuery({
    queryKey: ['balance', wallet.contractId],
    queryFn: () => penny.wallet.balance(wallet.contractId),
  });
  const device = useQuery({
    queryKey: ['devices', 'web'],
    queryFn: async (): Promise<DeviceKey | null> =>
      (await platform.store.devices.list()).find((d) => d.surface === 'web' && !d.revoked) ?? null,
  });
  const usage = useQuery({
    queryKey: ['capUsage', device.data?.id],
    queryFn: () => (device.data ? penny.wallet.capUsage(device.data) : null),
    enabled: device.data !== undefined,
  });
  const recent = useQuery({
    queryKey: ['receipts', 'recent'],
    queryFn: () => penny.receipts.list({ limit: 5 }),
  });
  const qr = useQuery({
    queryKey: ['qr', wallet.contractId],
    queryFn: () => QRCode.toDataURL(wallet.contractId, { margin: 1, width: 176 }),
    staleTime: Infinity,
  });

  const faucet = useMutation({
    mutationFn: () => claimTestFunds(config.merchantsOrigin, wallet.contractId),
    onSuccess: (r) => {
      if (r.ok) {
        penny.wallet.invalidate();
        void queryClient.invalidateQueries({ queryKey: ['balance'] });
      }
    },
  });

  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(wallet.contractId);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Page title="Wallet">
      <section className={card} aria-labelledby="balance-h">
        <h2 id="balance-h" className="text-sm text-stone-500">
          Balance
        </h2>
        <p className="mt-1 text-3xl font-semibold">
          {balance.data !== undefined ? (
            <Money value={formatUsdc(balance.data)} />
          ) : balance.isError ? (
            <span className="text-base text-red-700">{errorMessage(balance.error).title}</span>
          ) : (
            <span className="text-stone-400">…</span>
          )}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => faucet.mutate()}
            disabled={faucet.isPending}
            className={button}
          >
            {faucet.isPending ? 'Sending test USDC…' : 'Get test funds'}
          </button>
          {faucet.data?.ok === true && (
            <span role="status" className="text-sm text-emerald-800">
              +{formatUsdc(faucet.data.amount)} USDC ·{' '}
              <a
                href={explorerTx(faucet.data.tx)}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                transaction
              </a>
            </span>
          )}
          {faucet.data?.ok === false && (
            <span role="alert" className="text-sm text-red-800">
              {faucet.data.message}
            </span>
          )}
        </div>
      </section>

      <section className={card} aria-labelledby="limit-h">
        <h2 id="limit-h" className="sr-only">
          Daily limit
        </h2>
        {device.data === null ? (
          <p className="text-sm">
            This browser can't pay yet.{' '}
            <Link href="/onboard" className="text-orange-800 underline">
              Set it up
            </Link>
          </p>
        ) : usage.data ? (
          <CapMeter
            label="This browser"
            spent={usage.data.spent}
            cap={device.data?.capPerPeriod ?? 0n}
            spentLabel={formatUsdc(usage.data.spent)}
            capLabel={formatUsdc(device.data?.capPerPeriod ?? 0n)}
            estimated={usage.data.estimated}
            resetsLabel="The limit is enforced on-chain by your wallet; it rolls over 24 hours after each payment."
          />
        ) : (
          <p className="text-sm text-stone-500">Reading today's limit…</p>
        )}
      </section>

      <section className={card} aria-labelledby="recent-h">
        <div className="flex items-baseline justify-between">
          <h2 id="recent-h" className="font-medium">
            Recent payments
          </h2>
          <Link href="/history" className="text-sm text-orange-800 underline">
            All history
          </Link>
        </div>
        {recent.data !== undefined && recent.data.length === 0 && (
          <p className="mt-2 text-sm text-stone-500">
            No payments yet. Try the demo article on the merchant page.
          </p>
        )}
        <ul className="divide-y divide-stone-100">
          {recent.data?.map((r) => (
            <ReceiptRow
              key={r.id}
              receipt={r}
              amountLabel={formatUsdc(r.amount)}
              explorerTxUrl={explorerTx}
              when={timeAgo(r.createdAt, Date.now())}
            />
          ))}
        </ul>
      </section>

      <section className={`${card} flex flex-wrap items-center gap-4`} aria-labelledby="address-h">
        {qr.data !== undefined && (
          <img
            src={qr.data}
            alt="QR code of your wallet address"
            width={176}
            height={176}
            className="rounded"
          />
        )}
        <div className="min-w-0 flex-1 space-y-2">
          <h2 id="address-h" className="font-medium">
            Your address
          </h2>
          <p className="break-all font-mono text-sm">{wallet.contractId}</p>
          <div className="flex gap-3 text-sm">
            <button type="button" onClick={() => void copy()} className="text-orange-800 underline">
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a
              href={explorerAccount(wallet.contractId)}
              target="_blank"
              rel="noreferrer"
              className="underline"
            >
              View on explorer
            </a>
          </div>
          <p className="text-xs text-stone-500">Testnet USDC only. A smart-account (C…) address.</p>
        </div>
      </section>
    </Page>
  );
}
