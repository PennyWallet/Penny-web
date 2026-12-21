/**
 * Onboarding: (1) create a wallet with a passkey, deployed through /relay with fees sponsored, or reconnect one
 * this browser knows; (2) let this browser pay: a web device key with a 5 USDC/day limit enforced on-chain;
 * (3) the backup-passkey warning (W5). Each on-chain step is one passkey confirmation.
 *
 * Roadmap: R5.03, R5.04 · Req: W1, W2, W5, L1
 */
import { DEFAULTS, formatUsdc as usdc, type DeviceKey } from '@penny/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent, type ReactNode } from 'react';
import { Money } from '@penny/ui';
import { useApp } from '../app-context.js';
import { Loading, Notice, Skeleton, StepRuler, Tick } from '../components/Feedback.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { errorMessage } from '../lib/error-message.js';
import { passkeyWallet } from '../penny.js';

const EXPLORER_TX = 'https://stellar.expert/explorer/testnet/tx/';
const WEB_CAP = DEFAULTS.webCapPerDay;

const STEPS = ['Your wallet', 'This browser', 'Backup'] as const;

function TxLink({ hash, children }: { hash: string; children: ReactNode }) {
  return (
    <a
      href={`${EXPLORER_TX}${hash}`}
      target="_blank"
      rel="noreferrer"
      className="text-fine text-accent underline"
    >
      {children}
    </a>
  );
}

function Failure({ error }: { error: unknown }) {
  const m = errorMessage(error);
  return (
    <Notice tone="danger" role="alert">
      {m.title}
      {m.detail !== undefined && `: ${m.detail}`}
    </Notice>
  );
}

export function Onboard() {
  const { config, platform } = useApp();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const wallet = () => passkeyWallet(config, platform);
  const refresh = () => queryClient.invalidateQueries();

  const stored = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await platform.store.wallet.get()) ?? null,
  });
  const webDevice = useQuery({
    queryKey: ['devices', 'web'],
    queryFn: async (): Promise<DeviceKey | null> =>
      (await platform.store.devices.list()).find((d) => d.surface === 'web' && !d.revoked) ?? null,
  });

  const create = useMutation({
    mutationFn: (label: string) => wallet().create(label),
    onSuccess: refresh,
  });
  const connect = useMutation({ mutationFn: () => wallet().connect(), onSuccess: refresh });
  const addDevice = useMutation({
    mutationFn: () =>
      wallet().addDevice({ surface: 'web', label: 'This browser', capPerPeriod: WEB_CAP }),
    onSuccess: refresh,
  });

  if (stored.data === undefined || webDevice.data === undefined) {
    const error = stored.error ?? webDevice.error;
    return (
      <Page title="Create your wallet">
        {error !== null ? (
          <Failure error={error} />
        ) : (
          <Loading label="Checking this browser…">
            <div className="space-y-6">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-40 w-full rounded-card" />
            </div>
          </Loading>
        )}
      </Page>
    );
  }

  // Step 3: done.
  if (stored.data !== null && webDevice.data !== null) {
    return (
      <Page
        title="You're set up"
        lead="Your wallet is on Stellar testnet and this browser can pay from it."
      >
        <StepRuler steps={STEPS} current={2} />
        <div className="card">
          <div className="flex items-start gap-4 p-5 sm:p-6">
            <Tick className="size-9 shrink-0 text-positive" />
            <div className="min-w-0 space-y-3">
              <p className="text-body text-ink">
                This browser can pay up to{' '}
                <Money value={usdc(webDevice.data.capPerPeriod)} className="figure text-lead" /> a
                day. The limit is enforced by your wallet on-chain, not just by this app.
              </p>
              <dl className="space-y-1">
                <dt className="label">Wallet address</dt>
                <dd className="font-mono text-fine break-all text-ink-2">
                  {stored.data.contractId}
                </dd>
              </dl>
              {(create.data !== undefined || addDevice.data !== undefined) && (
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {create.data !== undefined && (
                    <TxLink hash={create.data.deployTx}>Wallet deploy transaction</TxLink>
                  )}
                  {addDevice.data !== undefined && (
                    <TxLink hash={addDevice.data.tx}>Device limit transaction</TxLink>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
        <Notice tone="caution" role="note" className="space-y-1 px-5 py-4">
          <p className="text-body font-semibold">Your passkey is the only way into this wallet.</p>
          <p className="text-ink-2">
            If you lose every device that holds it, the wallet and its funds can't be recovered.
            Keep the passkey synced (iCloud Keychain, Google Password Manager) or on a security key.
          </p>
        </Notice>
        <Link href="/" className="btn btn-primary w-full no-underline sm:w-auto">
          Go to my wallet
        </Link>
      </Page>
    );
  }

  // Step 2: a device key for this browser.
  if (stored.data !== null) {
    return (
      <Page
        title="Let this browser pay"
        lead="Penny gives this browser its own key, with a daily limit your wallet enforces on-chain. Your passkey confirms it once."
      >
        <StepRuler steps={STEPS} current={1} />
        <div className="card">
          <dl className="ledger px-5 sm:px-6">
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt className="text-body text-ink">Most it can spend a day</dt>
              <dd className="figure text-lead text-ink">
                <Money value={usdc(WEB_CAP)} />
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt className="text-body text-ink">Who enforces it</dt>
              <dd className="text-right text-fine text-ink-2">Your wallet, on-chain</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 py-4">
              <dt className="text-body text-ink">Where the key lives</dt>
              <dd className="text-right text-fine text-ink-2">This browser only</dd>
            </div>
          </dl>
          <div className="space-y-3 border-t border-rule p-5 sm:p-6">
            <button
              type="button"
              onClick={() => addDevice.mutate()}
              disabled={addDevice.isPending}
              className="btn btn-primary w-full sm:w-auto"
            >
              {addDevice.isPending
                ? 'Adding… (confirm the passkey, then ~10 s)'
                : `Allow up to ${usdc(WEB_CAP)} USDC a day`}
            </button>
            {addDevice.error !== null && <Failure error={addDevice.error} />}
          </div>
        </div>
      </Page>
    );
  }

  // Step 1: create or connect.
  const busy = create.isPending || connect.isPending;
  const failed = create.error ?? connect.error;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(name);
  };
  return (
    <Page
      title="Create your wallet"
      lead="Penny makes a wallet on Stellar testnet that only your passkey controls. No seed phrase, and you pay no fees to set it up."
    >
      <StepRuler steps={STEPS} current={0} />
      <form onSubmit={submit} className="card space-y-5 p-5 sm:p-6">
        <div className="space-y-1.5">
          <label htmlFor="passkey-name" className="block text-body font-semibold text-ink">
            Name for the passkey
          </label>
          <input
            id="passkey-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={64}
            autoComplete="username"
            placeholder="e.g. Ada"
            aria-describedby="passkey-name-hint"
            className="field sm:max-w-sm"
          />
          <p id="passkey-name-hint" className="text-fine text-ink-3">
            Your password manager lists the passkey under this name.
          </p>
        </div>
        <button type="submit" disabled={busy} className="btn btn-primary w-full sm:w-auto">
          {create.isPending
            ? 'Creating… (confirm the passkey, then ~10 s)'
            : 'Create wallet with a passkey'}
        </button>
      </form>
      <p className="text-fine text-ink-2">
        Already made one in this browser?{' '}
        <button
          type="button"
          onClick={() => connect.mutate()}
          disabled={busy}
          className="btn btn-quiet -ml-2 min-h-11 align-baseline text-fine disabled:opacity-60"
        >
          {connect.isPending ? 'Connecting…' : 'Connect with your passkey'}
        </button>
      </p>
      {failed !== null && <Failure error={failed} />}
    </Page>
  );
}
