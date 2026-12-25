/**
 * Home: balance, address + QR, today's limit for this browser (with an "estimated" label when it comes from
 * local receipts), recent payments, and "Get test funds". New users are sent to onboarding.
 *
 * Roadmap: R5.05 · Req: W3, W4, L3
 */
import { activeDevice, DEFAULTS, formatUsdc, type DeviceKey, type WalletRecord } from '@penny/core';
import { CapMeter, explorerAccount, explorerTx, Money, ReceiptRow, timeAgo } from '@penny/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { useState } from 'react';
import { useApp } from '../app-context.js';
import { Loading, Notice, ReceiptSkeleton, Skeleton } from '../components/Feedback.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { errorMessage } from '../lib/error-message.js';
import { claimTestFunds } from '../lib/faucet.js';
import { getPenny } from '../penny.js';

export function Home() {
  const { platform } = useApp();
  const wallet = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await platform.store.wallet.get()) ?? null,
  });

  if (wallet.isPending) {
    return (
      <Page title="Wallet">
        <Loading label="Opening your wallet…">
          <div className="card space-y-4 p-5 sm:p-6">
            <Skeleton className="h-4 w-16" />
            <Skeleton className="h-11 w-48" />
            <Skeleton className="h-11 w-36" />
          </div>
        </Loading>
      </Page>
    );
  }
  if (wallet.isError) {
    return (
      <Page title="Wallet">
        <Notice tone="danger" role="alert">
          Penny couldn't open its storage on this device. Reload the page; if it keeps happening,
          check that this browser allows site storage.
        </Notice>
      </Page>
    );
  }
  if (wallet.data === null) return <Welcome />;
  return <WalletHome wallet={wallet.data} />;
}

/** First run: what Penny does, and the limits that apply before any money moves. */
function Welcome() {
  const rules = [
    {
      what: "An agent's terminal can spend",
      amount: formatUsdc(DEFAULTS.cliCapPerDay),
      per: 'a day',
      how: 'Enforced on-chain by your wallet, whatever the agent does.',
    },
    {
      what: 'This browser can spend',
      amount: formatUsdc(DEFAULTS.webCapPerDay),
      per: 'a day',
      how: 'Enforced on-chain by your wallet, not just by this app.',
    },
    {
      what: 'Pays without asking',
      amount: formatUsdc(DEFAULTS.autoPayLimit),
      per: 'or less',
      how: 'In a browser, only on sites you trust. A terminal using --yes pays any site. Checked by Penny.',
    },
    {
      what: 'Most one site can take',
      amount: formatUsdc(DEFAULTS.siteBudgetPerDay),
      per: 'a day',
      how: 'Counted on each device. Checked by Penny; anything more is refused.',
    },
  ];
  const steps = [
    { what: '1. Create a wallet here and get test funds.' },
    { what: "2. Pair the agent's terminal, and approve it here.", command: 'stellar-pay login' },
    { what: '3. The agent pays on its own.', command: 'stellar-pay pay <url> --yes' },
  ];
  return (
    <Page
      display
      title="Give your agent a budget it can't exceed."
      lead="Your script or AI agent pays for APIs, articles and files that answer HTTP 402, in test USDC on Stellar testnet. The chain enforces its daily limit, and you can switch it off from here."
    >
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-5">
        <Link href="/onboard" className="btn btn-primary h-12 px-6 text-lead no-underline">
          Create a wallet
        </Link>
        <p className="text-fine text-ink-3">One passkey. No seed phrase, no fees to set up.</p>
      </div>

      <section aria-labelledby="agent-h" className="card mt-10 p-5 sm:mt-14 sm:p-6">
        <h2 id="agent-h" className="text-body font-semibold text-ink">
          How an agent pays
        </h2>
        <ol className="mt-4 space-y-4">
          {steps.map((s) => (
            <li key={s.what} className="text-body text-ink">
              {s.what}
              {s.command && (
                <code className="mt-1 block font-mono text-fine break-all text-ink-2">
                  {s.command}
                </code>
              )}
            </li>
          ))}
        </ol>
        <p className="mt-4 text-fine text-ink-3">
          <a
            href="https://github.com/PennyWallet/Penny/blob/main/apps/cli/README.md"
            target="_blank"
            rel="noreferrer"
            className="animate-swap text-fine text-positive"
          >
            Set up the command line
          </a>
          . You can also pay from this app or the browser extension.
        </p>
      </section>

      <section aria-labelledby="rules-h" className="card">
        <h2 id="rules-h" className="px-5 pt-5 text-body font-semibold text-ink sm:px-6">
          The limits, before you spend anything
        </h2>
        <dl className="ledger stagger px-5 pb-1 sm:px-6">
          {rules.map((r) => (
            <div
              key={r.what}
              className="grid grid-cols-1 gap-x-6 gap-y-1 py-4 sm:grid-cols-[1fr_auto] sm:items-baseline"
            >
              <dt className="text-body text-ink">
                {r.what}
                <span className="mt-0.5 block text-fine text-ink-3">{r.how}</span>
              </dt>
              <dd className="figure text-lead text-ink sm:text-right">
                <Money value={r.amount} />{' '}
                <span className="font-sans text-fine font-normal text-ink-3">{r.per}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <p className="text-fine text-ink-3">
        You can change the last two for this browser in Settings. Test USDC has no value, and Penny
        is unaudited.
      </p>
    </Page>
  );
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
      (await activeDevice(platform.store, 'web')) ?? null,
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
    onSuccess: async (r) => {
      if (!r.ok) return;
      penny.wallet.invalidate();
      // Waited for, so "arrived" never shows next to the old balance (R9.33).
      await queryClient.invalidateQueries({ queryKey: ['balance'] });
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
      {/* The passbook: what you hold, and what this browser may spend today. */}
      <div className="card">
        <section className="p-5 sm:p-6" aria-labelledby="balance-h">
          <h2 id="balance-h" className="label">
            Balance
          </h2>
          <div className="mt-2 min-h-11">
            {balance.data !== undefined ? (
              <p key="value" className="figure animate-swap text-figure text-ink">
                <Money value={formatUsdc(balance.data)} />
              </p>
            ) : balance.isError ? (
              <p role="alert" className="text-body text-danger">
                {errorMessage(balance.error).title}
              </p>
            ) : (
              <Loading label="Reading your balance…">
                <Skeleton className="h-11 w-44" />
              </Loading>
            )}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
            <button
              type="button"
              onClick={() => faucet.mutate()}
              disabled={faucet.isPending}
              className="btn btn-primary"
            >
              {faucet.isPending ? 'Sending test USDC…' : 'Get test funds'}
            </button>
            {faucet.data?.ok === true && (
              <span role="status" className="animate-swap text-fine text-positive">
                +{formatUsdc(faucet.data.amount)} USDC arrived ·{' '}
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
              <span role="alert" className="animate-swap text-fine text-danger">
                {faucet.data.message}
              </span>
            )}
          </div>
        </section>

        <section className="border-t border-rule p-5 sm:p-6" aria-labelledby="limit-h">
          <h2 id="limit-h" className="sr-only">
            Daily limit
          </h2>
          {device.data === null ? (
            <div className="animate-swap flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <p className="text-body font-semibold text-ink">This browser can't pay yet.</p>
                <p className="text-fine text-ink-3">
                  It needs its own key with a daily limit, which your passkey sets on-chain.
                </p>
              </div>
              <Link
                href="/onboard"
                className="btn btn-secondary shrink-0 self-start no-underline sm:self-auto"
              >
                Set it up
              </Link>
            </div>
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
            <Loading label="Reading today's limit…">
              <div className="space-y-3">
                <div className="flex justify-between">
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-5 w-36" />
                </div>
                <Skeleton className="h-2 w-full" />
              </div>
            </Loading>
          )}
        </section>
      </div>

      <section className="card" aria-labelledby="recent-h">
        <div className="flex items-baseline justify-between gap-4 px-5 pt-4 sm:px-6">
          <h2 id="recent-h" className="text-body font-semibold text-ink">
            Recent payments
          </h2>
          <Link href="/history" className="btn btn-quiet -mr-2 text-fine">
            All history
          </Link>
        </div>
        <div className="px-5 pb-1.5 sm:px-6">
          {recent.data === undefined ? (
            <Loading label="Reading recent payments…">
              <ReceiptSkeleton rows={2} />
            </Loading>
          ) : recent.data.length === 0 ? (
            <p className="pt-1 pb-4 text-fine text-ink-3">
              No payments yet. Get test funds, then buy something from the{' '}
              <a href={config.merchantsOrigin} className="text-accent underline">
                demo shops
              </a>
              .
            </p>
          ) : (
            <ul className="ledger stagger">
              {recent.data.map((r) => (
                <ReceiptRow
                  key={r.id}
                  receipt={r}
                  amountLabel={formatUsdc(r.amount)}
                  explorerTxUrl={explorerTx}
                  when={timeAgo(r.createdAt, Date.now())}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      <section
        className="card grid gap-5 p-5 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-6 sm:p-6"
        aria-labelledby="address-h"
      >
        <div className="size-[136px] shrink-0 overflow-hidden rounded-control sm:size-[152px]">
          {qr.data !== undefined ? (
            <img
              src={qr.data}
              alt="QR code of your wallet address"
              width={176}
              height={176}
              className="animate-fade-in size-full [image-rendering:pixelated]"
            />
          ) : (
            <Skeleton className="size-full" />
          )}
        </div>
        <div className="min-w-0 space-y-3">
          <h2 id="address-h" className="text-body font-semibold text-ink">
            Your address
          </h2>
          <p className="font-mono text-fine leading-6 break-all text-ink-2">
            {chunk(wallet.contractId).map((part, i) => (
              <span key={i} className="mr-[0.5ch] inline-block">
                {part}
              </span>
            ))}
          </p>
          <div className="-ml-2 flex flex-wrap items-center gap-1">
            <button type="button" onClick={() => void copy()} className="btn btn-quiet">
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a
              href={explorerAccount(wallet.contractId)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-quiet no-underline"
            >
              View on explorer
            </a>
            <span role="status" className="sr-only">
              {copied ? 'Address copied' : ''}
            </span>
          </div>
          <p className="text-fine text-ink-3">
            A smart-account (C…) address on Stellar testnet. Send test USDC only.
          </p>
        </div>
      </section>
    </Page>
  );
}

/** Groups of four characters, so a long address can be read aloud and compared. Copying copies it whole. */
function chunk(address: string): string[] {
  return address.match(/.{1,4}/g) ?? [address];
}
