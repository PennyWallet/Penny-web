/**
 * Create a wallet with a passkey (deployed through /relay, fees sponsored), or reconnect one this browser
 * knows; then the backup-passkey warning (W5).
 *
 * Roadmap: R5.03 (R5.04 adds the web device key) · Req: W1, W2, W5
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useApp } from '../app-context.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { errorMessage } from '../lib/error-message.js';
import { passkeyWallet } from '../penny.js';

const EXPLORER_TX = 'https://stellar.expert/explorer/testnet/tx/';

export function Onboard() {
  const { config, platform } = useApp();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const wallet = () => passkeyWallet(config, platform);

  const create = useMutation({
    mutationFn: (label: string) => wallet().create(label),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wallet'] }),
  });
  const connect = useMutation({
    mutationFn: () => wallet().connect(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wallet'] }),
  });
  const busy = create.isPending || connect.isPending;
  const failed = create.error ?? connect.error;

  if (create.data !== undefined || connect.data !== undefined) {
    const contractId = create.data?.wallet.contractId ?? connect.data?.contractId ?? '';
    return (
      <Page title={create.data !== undefined ? 'Your wallet is ready' : 'Wallet connected'}>
        <p className="break-all font-mono text-sm">{contractId}</p>
        {create.data !== undefined && (
          <a
            href={`${EXPLORER_TX}${create.data.deployTx}`}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-orange-800 underline"
          >
            See the deploy transaction
          </a>
        )}
        <div role="note" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          <p className="font-medium">Your passkey is the only way into this wallet.</p>
          <p className="mt-1">
            If you lose every device that holds it, the wallet and its funds can't be recovered.
            Keep the passkey synced (iCloud Keychain, Google Password Manager) or on a security key.
          </p>
        </div>
        <Link
          href="/"
          className="inline-block rounded-lg bg-orange-700 px-4 py-2 font-medium text-white hover:bg-orange-800"
        >
          Go to my wallet
        </Link>
      </Page>
    );
  }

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
        <button
          type="submit"
          disabled={busy}
          className="rounded-lg bg-orange-700 px-4 py-2 font-medium text-white hover:bg-orange-800 disabled:opacity-60"
        >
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
      {failed !== null && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {errorMessage(failed).title}
          {errorMessage(failed).detail !== undefined && `: ${errorMessage(failed).detail}`}
        </p>
      )}
    </Page>
  );
}
