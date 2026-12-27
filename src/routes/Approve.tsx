/**
 * Pairing (ARCHITECTURE.md §6.7): the extension or the CLI opens /approve#pk=…&label=…&surface=…&cap=…&cb=….
 * The page shows who is asking, the daily limit, and the 6-character code; the user checks it matches the code
 * on the device, then the passkey adds the device's rule. The result goes back to the device (extension
 * message or loopback), which verifies it on-chain itself. With no callback, the user copies it over.
 *
 * A terminal can also ask to pay only some sellers. The page lists them with their addresses, because the names are
 * the terminal's own words, and the passkey puts the list on-chain (D47). They share the daily limit (D48).
 *
 * Roadmap: R5.07, R8.01, R9.77 · Req: L2, L8
 */
import {
  formatUsdc,
  pairingCode,
  parseApproveFragment,
  sellerShare,
  type PairingRequest,
} from '@penny/core';
import { explorerTx, PairingCode } from '@penny/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { useApp } from '../app-context.js';
import { Notice, Tick } from '../components/Feedback.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { SellerList } from '../components/SellerList.js';
import { errorMessage } from '../lib/error-message.js';
import { callbackTarget, sendCallback, type CallbackTarget } from '../lib/pairing-callback.js';
import { passkeyWallet } from '../penny.js';

const SURFACE: Record<PairingRequest['surface'], string> = {
  extension: 'Browser extension',
  cli: 'Terminal app',
};

type Parsed =
  { ok: true; req: PairingRequest; target: CallbackTarget } | { ok: false; why: string };

function subscribeHash(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

function readLink(hash: string): Parsed {
  let req: PairingRequest;
  try {
    req = parseApproveFragment(hash);
  } catch {
    return {
      ok: false,
      why: 'This pairing link is incomplete or damaged. Start pairing again on the device.',
    };
  }
  const target = callbackTarget(req.callback);
  if (target === null) {
    return {
      ok: false,
      why: "This link asks Penny to send your wallet to a place it doesn't allow. Don't use it.",
    };
  }
  return { ok: true, req, target };
}

export function Approve() {
  // Re-read on every hash change: the page must never show one request while the address names another.
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);
  const parsed = useMemo(() => readLink(hash), [hash]);
  const lead =
    'Your browser extension or the terminal app gets its own key and daily limit here, confirmed by your passkey.';
  if (!parsed.ok) {
    return (
      <Page title="Pair a device" lead={lead}>
        <Notice tone="danger" role="alert">
          {parsed.why}
        </Notice>
        <Link href="/devices" className="btn btn-secondary no-underline">
          See your devices
        </Link>
      </Page>
    );
  }
  // key: a new link starts fresh (the "codes match" tick and any result belong to the old one).
  return <ApproveRequest key={hash} req={parsed.req} target={parsed.target} lead={lead} />;
}

function ApproveRequest({
  req,
  target,
  lead,
}: {
  req: PairingRequest;
  target: CallbackTarget;
  lead: string;
}) {
  const { config, platform } = useApp();
  const queryClient = useQueryClient();
  const [matches, setMatches] = useState(false);
  const wallet = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await platform.store.wallet.get()) ?? null,
  });
  const code = useQuery({
    queryKey: ['pairingCode', req.publicKey],
    queryFn: () => pairingCode(req.publicKey),
  });
  const approve = useMutation({
    mutationFn: async () => {
      const out = await passkeyWallet(config, platform).approvePairing(req);
      let delivery: 'sent' | 'manual' | 'failed';
      try {
        delivery = await sendCallback(target, out.callback);
      } catch {
        delivery = 'failed';
      }
      return { ...out, delivery };
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['devices'] }),
  });

  if (wallet.data === null) {
    return (
      <Page title="Pair a device" lead={lead}>
        <p className="text-ink-2">
          You need a Penny wallet on this browser before you can add other devices.
        </p>
        <Link href="/onboard" className="btn btn-primary no-underline">
          Create a wallet
        </Link>
      </Page>
    );
  }

  if (approve.data !== undefined) {
    const { device, tx, callback, delivery } = approve.data;
    return (
      <Page title="Device paired">
        <div role="status" className="card animate-swap flex items-center gap-4 p-5 sm:p-6">
          <Tick className="size-10 shrink-0 text-positive" />
          <div className="min-w-0">
            <p className="font-medium">
              {device.label} can now pay{' '}
              {device.sellers === undefined ? '' : 'only the sellers you approved, '}up to{' '}
              {formatUsdc(device.capPerPeriod)} USDC a day.
            </p>
            <p className="text-fine text-ink-2">
              Rule {device.contextRuleId} ·{' '}
              <a href={explorerTx(tx)} target="_blank" rel="noreferrer">
                transaction
              </a>
            </p>
          </div>
        </div>
        {delivery === 'sent' ? (
          <Notice tone="positive" role="status">
            Sent to the {SURFACE[req.surface].toLowerCase()}. It will check the chain itself before
            it trusts this.
          </Notice>
        ) : (
          <div className="card space-y-3 p-5 sm:p-6">
            <p className="text-ink-2">
              {delivery === 'failed'
                ? "Penny couldn't reach the device. Copy these into it instead:"
                : 'Copy these into the device to finish:'}
            </p>
            <dl className="space-y-2 font-mono text-fine">
              <div>
                <dt className="label">Wallet</dt>
                <dd className="break-all">{callback.contractId}</dd>
              </div>
              <div>
                <dt className="label">Rule</dt>
                <dd>{callback.ruleId}</dd>
              </div>
            </dl>
          </div>
        )}
        <Link href="/devices" className="btn btn-secondary no-underline">
          See your devices
        </Link>
      </Page>
    );
  }

  return (
    <Page title="Pair a device" lead={lead}>
      <div className="card space-y-5 p-5 sm:p-6">
        <dl className="space-y-3">
          <Row term="Device" value={req.label} />
          <Row term="Kind" value={SURFACE[req.surface]} />
          <Row term="Daily limit" value={`${formatUsdc(limitOf(req))} USDC, enforced on-chain`} />
          {req.surface === 'cli' && req.sellers === undefined && (
            <Row term="Can pay" value="Any seller" />
          )}
        </dl>
        {req.sellers !== undefined && (
          <section aria-labelledby="sellers" className="space-y-3">
            <h2 id="sellers" className="font-medium">
              It can pay only {req.sellers.length === 1 ? 'this seller' : 'these sellers'}, enforced
              on-chain
            </h2>
            <SellerList sellers={req.sellers} dailyLimit={BigInt(req.capUsdc)} />
            <p className="text-fine text-ink-2">
              The device supplied the names. The chain checks the addresses.
            </p>
          </section>
        )}
        {code.data !== undefined && <PairingCode code={code.data} />}
        <p className="text-fine text-ink-2">
          The same code must be showing on the device. If it isn't, close this page: someone else's
          key is asking.
        </p>
        <label className="flex min-h-11 items-center gap-3">
          <input
            type="checkbox"
            checked={matches}
            onChange={(e) => setMatches(e.target.checked)}
            className="size-5 accent-accent"
          />
          The code on my device matches
        </label>
        {approve.isError && (
          <Notice tone="danger" role="alert">
            {errorMessage(approve.error).title}
            {errorMessage(approve.error).detail !== undefined &&
              `: ${errorMessage(approve.error).detail}`}
          </Notice>
        )}
        <button
          type="button"
          className="btn btn-primary w-full sm:w-auto"
          disabled={!matches || approve.isPending || wallet.data === undefined}
          onClick={() => approve.mutate()}
        >
          {approve.isPending ? 'Waiting for your passkey…' : 'Approve with passkey'}
        </button>
      </div>
    </Page>
  );
}

/** What the device can spend a day. Sellers get whole cents each, so together it can be a little less (D48). */
function limitOf({ capUsdc, sellers }: PairingRequest): bigint {
  const limit = BigInt(capUsdc);
  return sellers === undefined
    ? limit
    : sellerShare(limit, sellers.length) * BigInt(sellers.length);
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-rule pb-3 last:border-0 last:pb-0">
      <dt className="label">{term}</dt>
      <dd className="text-right font-medium break-words">{value}</dd>
    </div>
  );
}
