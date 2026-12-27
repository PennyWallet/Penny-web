/**
 * Every browser or app that can pay from this wallet, with its daily limit and today's use (read from the
 * chain). Revoking removes the device's on-chain rule with one passkey prompt; from then on its key can't move
 * money, wherever that key is (L4).
 *
 * Roadmap: R5.08 · Req: L4
 */
import { formatUsdc, walletDevices, type DeviceKey, type Surface } from '@penny/core';
import { CapMeter, explorerTx } from '@penny/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApp } from '../app-context.js';
import { Loading, Notice, Skeleton } from '../components/Feedback.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { SellerList } from '../components/SellerList.js';
import { errorMessage } from '../lib/error-message.js';
import { getPenny, passkeyWallet } from '../penny.js';

const SURFACE: Record<Surface, string> = {
  web: 'Web app',
  extension: 'Browser extension',
  cli: 'Terminal',
};

export function Devices() {
  const { platform } = useApp();
  const devices = useQuery({
    queryKey: ['devices', 'all'],
    queryFn: () => walletDevices(platform.store),
  });
  const list = [...(devices.data ?? [])].sort(
    (a, b) => Number(a.revoked) - Number(b.revoked) || b.createdAt - a.createdAt,
  );
  return (
    <Page
      title="Devices"
      lead="Each device has its own key and its own daily limit, enforced on-chain by your wallet."
    >
      {devices.data === undefined ? (
        <Loading label="Reading your devices…">
          <div className="card space-y-4 p-5 sm:p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-64" />
            <Skeleton className="h-2 w-full" />
          </div>
        </Loading>
      ) : list.length === 0 ? (
        <div className="card space-y-3 p-5 sm:p-6">
          <p className="text-body text-ink">No devices yet.</p>
          <Link href="/onboard" className="btn btn-primary no-underline">
            Set up this browser
          </Link>
        </div>
      ) : (
        <ul className="card ledger stagger overflow-hidden" aria-label="Devices">
          {list.map((d) => (
            <DeviceItem key={d.id} device={d} />
          ))}
        </ul>
      )}
      <p className="text-fine text-ink-3">
        To add your browser extension, open it and choose “Connect to your Penny wallet”; it will
        send you to a pairing page here. Devices added from another browser are listed in{' '}
        <Link href="/settings" className="text-accent underline">
          Settings
        </Link>
        , under who can use this wallet.
      </p>
    </Page>
  );
}

function DeviceItem({ device }: { device: DeviceKey }) {
  const { config, platform } = useApp();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const usage = useQuery({
    queryKey: ['capUsage', device.id],
    queryFn: () => getPenny(config, platform).wallet.capUsage(device),
    enabled: !device.revoked,
  });
  const revoke = useMutation({
    mutationFn: () => passkeyWallet(config, platform).revokeDevice(device.id),
    onSuccess: () => {
      setConfirming(false);
      void queryClient.invalidateQueries({ queryKey: ['devices'] });
    },
  });

  return (
    <li className={`space-y-4 p-5 sm:p-6 ${device.revoked ? 'bg-paper/60' : ''}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-0.5">
          <p
            className={`truncate text-lead font-semibold ${device.revoked ? 'text-ink-2' : 'text-ink'}`}
          >
            {device.label}
          </p>
          <p className="text-fine text-ink-3">
            {SURFACE[device.surface]} · rule {device.contextRuleId} · added{' '}
            {new Date(device.createdAt).toLocaleDateString()}
          </p>
        </div>
        {device.revoked && (
          <span className="flex shrink-0 items-center gap-1.5 text-fine font-medium text-ink-3">
            <span aria-hidden="true" className="size-1.5 rotate-45 border border-ink-3" />
            Revoked
          </span>
        )}
      </div>

      {!device.revoked && usage.data && (
        <CapMeter
          label="Today"
          spent={usage.data.spent}
          cap={device.capPerPeriod}
          spentLabel={formatUsdc(usage.data.spent)}
          capLabel={formatUsdc(device.capPerPeriod)}
          estimated={usage.data.estimated}
        />
      )}
      {!device.revoked && usage.isPending && (
        <Loading label="Reading today's use from the chain…">
          <div className="space-y-2.5">
            <div className="flex justify-between">
              <Skeleton className="h-5 w-14" />
              <Skeleton className="h-5 w-36" />
            </div>
            <Skeleton className="h-2 w-full" />
          </div>
        </Loading>
      )}
      {!device.revoked && usage.isError && (
        <p className="text-fine text-ink-3">Couldn't read today's use from the chain.</p>
      )}

      {!device.revoked && device.sellers !== undefined && (
        <section aria-label="Approved sellers" className="space-y-2">
          <p className="text-fine text-ink-2">Can pay only these sellers, enforced on-chain</p>
          <SellerList sellers={device.sellers} dailyLimit={device.capPerPeriod} />
        </section>
      )}

      {revoke.data !== undefined && (
        <p role="status" className="animate-swap text-fine text-positive">
          Revoked
          {revoke.data.tx !== undefined && (
            <>
              {' · '}
              <a
                href={explorerTx(revoke.data.tx)}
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
      {revoke.isError && (
        <Notice tone="danger" role="alert">
          {errorMessage(revoke.error).title}
          {errorMessage(revoke.error).detail !== undefined &&
            `: ${errorMessage(revoke.error).detail}`}
        </Notice>
      )}

      {!device.revoked &&
        (confirming ? (
          <div
            role="group"
            aria-label={`Confirm revoking ${device.label}`}
            className="animate-swap space-y-3 rounded-control bg-danger-wash p-4"
          >
            <p className="text-body text-ink">
              Revoke {device.label}? Its key will stop working on-chain right away
              {device.surface === 'web'
                ? ', and this browser will need to be set up again to pay'
                : ''}
              . Your passkey will ask you to confirm.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => revoke.mutate()}
                disabled={revoke.isPending}
                className="btn btn-danger"
              >
                {revoke.isPending ? 'Revoking…' : 'Revoke'}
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
          <div className="-mb-2 -ml-2">
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="btn btn-quiet-danger text-fine"
            >
              Revoke…
            </button>
          </div>
        ))}
    </li>
  );
}
