/**
 * Every browser or app that can pay from this wallet, with its daily limit and today's use (read from the
 * chain). Revoking removes the device's on-chain rule with one passkey prompt; from then on its key can't move
 * money, wherever that key is (L4).
 *
 * Roadmap: R5.08 · Req: L4
 */
import { formatUsdc, type DeviceKey, type Surface } from '@penny/core';
import { CapMeter } from '@penny/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApp } from '../app-context.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { errorMessage } from '../lib/error-message.js';
import { explorerTx } from '../lib/explorer.js';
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
    queryFn: () => platform.store.devices.list(),
  });
  const list = [...(devices.data ?? [])].sort(
    (a, b) => Number(a.revoked) - Number(b.revoked) || b.createdAt - a.createdAt,
  );
  return (
    <Page title="Devices">
      <p className="text-sm text-stone-600">
        Each device has its own key and its own daily limit, enforced on-chain by your wallet. To
        add your browser extension, open it and choose “Connect to Penny”; it will send you to a
        pairing page here.
      </p>
      {devices.data !== undefined && list.length === 0 && (
        <p>
          No devices yet.{' '}
          <Link href="/onboard" className="underline">
            Set up this browser
          </Link>
        </p>
      )}
      <ul className="space-y-3">
        {list.map((d) => (
          <DeviceItem key={d.id} device={d} />
        ))}
      </ul>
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
    <li className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{device.label}</p>
          <p className="text-xs text-stone-500">
            {SURFACE[device.surface]} · rule {device.contextRuleId} · added{' '}
            {new Date(device.createdAt).toLocaleDateString()}
          </p>
        </div>
        {device.revoked && (
          <span className="rounded bg-stone-200 px-1.5 py-0.5 text-xs">Revoked</span>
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
      {!device.revoked && usage.isError && (
        <p className="text-sm text-stone-500">Couldn't read today's use from the chain.</p>
      )}

      {revoke.data !== undefined && (
        <p role="status" className="text-sm text-emerald-800">
          Revoked ·{' '}
          <a
            href={explorerTx(revoke.data.tx)}
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            transaction
          </a>
        </p>
      )}
      {revoke.isError && (
        <p role="alert" className="text-sm text-red-800">
          {errorMessage(revoke.error).title}
          {errorMessage(revoke.error).detail !== undefined &&
            `: ${errorMessage(revoke.error).detail}`}
        </p>
      )}

      {!device.revoked &&
        (confirming ? (
          <div
            role="group"
            aria-label={`Confirm revoking ${device.label}`}
            className="space-y-2 text-sm"
          >
            <p>
              Revoke {device.label}? Its key will stop working on-chain right away
              {device.surface === 'web'
                ? ', and this browser will need to be set up again to pay'
                : ''}
              . Your passkey will ask you to confirm.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => revoke.mutate()}
                disabled={revoke.isPending}
                className="rounded-lg bg-red-700 px-3 py-1.5 font-medium text-white disabled:opacity-60"
              >
                {revoke.isPending ? 'Revoking…' : 'Revoke'}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="underline">
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="text-sm text-red-800 underline"
          >
            Revoke…
          </button>
        ))}
    </li>
  );
}
