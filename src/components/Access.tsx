/**
 * Who can use this wallet, read from the chain: every passkey and device, including ones this browser never saw
 * (a lost phone's). Add a backup passkey, get its recovery link again, or remove anything except the passkey in
 * use.
 *
 * Roadmap: R8.03 · Req: W5, W6, L4 · Design: Decision.md D36
 */
import { handoffLink, type WalletAccess } from '@penny/core';
import { explorerTx } from '@penny/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app-context.js';
import { errorMessage } from '../lib/error-message.js';
import { getPenny, passkeyWallet } from '../penny.js';
import { Loading, Notice, Skeleton } from './Feedback.js';
import { WalletLink } from './WalletLink.js';

function Failure({ error }: { error: unknown }) {
  const m = errorMessage(error);
  return (
    <Notice tone="danger" role="alert">
      {m.title}
      {m.detail !== undefined && `: ${m.detail}`}
    </Notice>
  );
}

export function Access() {
  const { config, platform } = useApp();
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const section = useRef<HTMLElement>(null);
  // The page is drawn after its data loads, so the browser can't follow `#access-h` by itself.
  useEffect(() => {
    if (window.location.hash === '#access-h') section.current?.scrollIntoView();
  }, []);
  const wallet = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await platform.store.wallet.get()) ?? null,
  });
  const access = useQuery({
    queryKey: ['access', wallet.data?.contractId],
    queryFn: () => getPenny(config, platform).access(),
    enabled: wallet.data != null,
  });
  const add = useMutation({
    mutationFn: async () =>
      handoffLink(
        config.pwaOrigin,
        (await passkeyWallet(config, platform).addBackupPasskey()).handoff,
      ),
    onSuccess: () => {
      setAdding(false);
      void queryClient.invalidateQueries({ queryKey: ['access'] });
    },
  });
  const passkeys = (access.data ?? []).filter((a) => a.kind === 'passkey').length;

  return (
    <section ref={section} aria-labelledby="access-h" className="card">
      <div className="space-y-1 px-5 pt-4 sm:px-6">
        <h2 id="access-h" className="text-body font-semibold text-ink">
          Who can use this wallet
        </h2>
        <p className="text-fine text-ink-3">
          Read from the chain, so it includes devices this browser has never seen.
        </p>
      </div>

      {access.isPending ? (
        <div className="p-5 sm:p-6">
          <Loading label="Reading who can use this wallet…">
            <div className="space-y-3">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-5 w-56" />
            </div>
          </Loading>
        </div>
      ) : access.isError ? (
        <div className="p-5 sm:p-6">
          <Failure error={access.error} />
        </div>
      ) : (
        <ul className="ledger mt-1 px-5 sm:px-6">
          {access.data.map((a) => (
            <AccessItem
              key={a.ruleId}
              access={a}
              current={a.credentialId !== undefined && a.credentialId === wallet.data?.credentialId}
            />
          ))}
        </ul>
      )}

      <div className="space-y-4 border-t border-rule p-5 sm:p-6">
        {add.data !== undefined ? (
          <div className="space-y-4">
            <Notice tone="caution" role="status" className="space-y-1">
              <p className="font-semibold">Backup passkey added. Save this recovery link now.</p>
              <p className="text-ink-2">
                If you lose your main passkey, you need both the backup passkey and this link. Keep
                the link outside this device: print it, or save it with your backup key.
              </p>
            </Notice>
            <WalletLink link={add.data} alt="QR code of your recovery link" />
          </div>
        ) : adding ? (
          <div
            role="group"
            aria-label="Add a backup passkey"
            className="animate-swap space-y-3 rounded-control bg-caution-wash p-4"
          >
            <p className="text-body text-ink">
              Save the backup somewhere other than your main passkey: a security key, another phone
              or a different password manager. In the same place, you would lose both together.
            </p>
            <p className="text-fine text-ink-2">
              It gets full control of this wallet by itself, so anyone who has it can use your
              money. You will confirm twice: once to make it, once with your current passkey.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => add.mutate()}
                disabled={add.isPending}
                className="btn btn-primary"
              >
                {add.isPending ? 'Adding… (confirm both prompts)' : 'Make the backup passkey'}
              </button>
              <button
                type="button"
                onClick={() => setAdding(false)}
                disabled={add.isPending}
                className="btn btn-secondary"
              >
                Not now
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {passkeys === 1 && (
              <p className="text-fine text-ink-2">
                Only one passkey opens this wallet. If you lose it, the money in it is gone.
              </p>
            )}
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="btn btn-secondary w-full sm:w-auto"
            >
              Add a backup passkey
            </button>
          </div>
        )}
        {add.error !== null && <Failure error={add.error} />}
      </div>
    </section>
  );
}

function describe(a: WalletAccess, current: boolean): { title: string; detail: string } {
  if (a.kind === 'passkey')
    return {
      title: a.name === 'owner:backup' ? 'Backup passkey' : 'Main passkey',
      detail: current ? 'Full control · the one this browser uses' : 'Full control',
    };
  if (a.kind === 'device')
    return { title: a.name.replace(/^dev:/, ''), detail: 'Device · pays within its daily limit' };
  return { title: a.name, detail: 'Not added by Penny' };
}

function AccessItem({ access: a, current }: { access: WalletAccess; current: boolean }) {
  const { config, platform } = useApp();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const { title, detail } = describe(a, current);
  const isBackup = a.kind === 'passkey' && a.name === 'owner:backup';
  const link = useMutation({
    mutationFn: async () =>
      handoffLink(
        config.pwaOrigin,
        await passkeyWallet(config, platform).exportHandoff(a.credentialId),
      ),
  });
  const remove = useMutation({
    mutationFn: () => passkeyWallet(config, platform).removeAccess(a.ruleId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['access'] });
      void queryClient.invalidateQueries({ queryKey: ['devices'] });
    },
  });

  return (
    <li className="space-y-3 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-body font-semibold text-ink">{title}</p>
          <p className="text-fine text-ink-3">
            {detail} · rule {a.ruleId}
          </p>
        </div>
        <div className="-mr-2 flex shrink-0">
          {isBackup && link.data === undefined && (
            <button
              type="button"
              onClick={() => link.mutate()}
              disabled={link.isPending}
              className="btn btn-quiet text-fine"
            >
              Recovery link
            </button>
          )}
          {!current && !confirming && remove.data === undefined && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label={`Remove ${title}`}
              className="btn btn-quiet-danger text-fine"
            >
              Remove…
            </button>
          )}
        </div>
      </div>
      {link.data !== undefined && (
        <WalletLink link={link.data} alt="QR code of your recovery link" />
      )}
      {link.error !== null && <Failure error={link.error} />}
      {confirming && remove.data === undefined && (
        <div
          role="group"
          aria-label={`Confirm removing ${title}`}
          className="animate-swap space-y-3 rounded-control bg-danger-wash p-4"
        >
          <p className="text-body text-ink">
            {a.kind === 'passkey'
              ? `Remove the ${title.toLowerCase()}? It will no longer open this wallet, and this can't be undone.`
              : `Remove ${title}? Its key will stop working on-chain right away.`}{' '}
            Your passkey will ask you to confirm.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
              className="btn btn-danger"
            >
              {remove.isPending ? 'Removing…' : 'Remove'}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={remove.isPending}
              className="btn btn-secondary"
            >
              Keep it
            </button>
          </div>
        </div>
      )}
      {remove.data !== undefined && (
        <p role="status" className="animate-swap text-fine text-positive">
          Removed
          {remove.data.tx !== undefined && (
            <>
              {' · '}
              <a
                href={explorerTx(remove.data.tx)}
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                transaction
              </a>
            </>
          )}
        </p>
      )}
      {remove.error !== null && <Failure error={remove.error} />}
    </li>
  );
}
