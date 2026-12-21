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
import { useApp } from '../app-context.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { errorMessage } from '../lib/error-message.js';
import { passkeyWallet } from '../penny.js';

const EXPLORER_TX = 'https://stellar.expert/explorer/testnet/tx/';
const WEB_CAP = DEFAULTS.webCapPerDay;

const button =
  'rounded-lg bg-orange-700 px-4 py-2 font-medium text-white hover:bg-orange-800 disabled:opacity-60';

function TxLink({ hash, children }: { hash: string; children: ReactNode }) {
  return (
    <a
      href={`${EXPLORER_TX}${hash}`}
      target="_blank"
      rel="noreferrer"
      className="text-sm text-orange-800 underline"
    >
      {children}
    </a>
  );
}

function Failure({ error }: { error: unknown }) {
  const m = errorMessage(error);
  return (
    <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
      {m.title}
      {m.detail !== undefined && `: ${m.detail}`}
    </p>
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
    return <Page title="Create your wallet">{error !== null && <Failure error={error} />}</Page>;
  }

  // Step 3: done.
  if (stored.data !== null && webDevice.data !== null) {
    return (
      <Page title="You're set up">
        <p className="break-all font-mono text-sm">{stored.data.contractId}</p>
        <p>
          This browser can pay up to {usdc(webDevice.data.capPerPeriod)} USDC a day. The limit is
          enforced by your wallet on-chain, not just by this app.
        </p>
        <div className="flex flex-col gap-1">
          {create.data !== undefined && (
            <TxLink hash={create.data.deployTx}>Wallet deploy transaction</TxLink>
          )}
          {addDevice.data !== undefined && (
            <TxLink hash={addDevice.data.tx}>Device limit transaction</TxLink>
          )}
        </div>
        <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-medium">Your passkey is the only way into this wallet.</p>
          <p className="mt-1">
            If you lose every device that holds it, the wallet and its funds can't be recovered.
            Keep the passkey synced (iCloud Keychain, Google Password Manager) or on a security key.
          </p>
        </div>
        <Link href="/" className={`inline-block ${button}`}>
          Go to my wallet
        </Link>
      </Page>
    );
  }

  // Step 2: a device key for this browser.
  if (stored.data !== null) {
    return (
      <Page title="Let this browser pay">
        <p>
          Penny gives this browser its own key, allowed to spend up to {usdc(WEB_CAP)} USDC a day
          from your wallet. Your wallet enforces the limit on-chain. Your passkey confirms it once.
        </p>
        <button
          type="button"
          onClick={() => addDevice.mutate()}
          disabled={addDevice.isPending}
          className={button}
        >
          {addDevice.isPending
            ? 'Adding… (confirm the passkey, then ~10 s)'
            : `Allow up to ${usdc(WEB_CAP)} USDC a day`}
        </button>
        {addDevice.error !== null && <Failure error={addDevice.error} />}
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
    <Page title="Create your wallet">
      <p>
        Penny makes a wallet on Stellar testnet that only your passkey controls. No seed phrase, and
        you pay no fees to set it up.
      </p>
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="text-sm font-medium">Name for the passkey</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={64}
            autoComplete="username"
            placeholder="e.g. Ada"
            className="mt-1 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2"
          />
        </label>
        <button type="submit" disabled={busy} className={button}>
          {create.isPending
            ? 'Creating… (confirm the passkey, then ~10 s)'
            : 'Create wallet with a passkey'}
        </button>
      </form>
      <p className="text-sm text-stone-600">
        Already made one in this browser?{' '}
        <button
          type="button"
          onClick={() => connect.mutate()}
          disabled={busy}
          className="text-orange-800 underline disabled:opacity-60"
        >
          {connect.isPending ? 'Connecting…' : 'Connect with your passkey'}
        </button>
      </p>
      {failed !== null && <Failure error={failed} />}
    </Page>
  );
}
