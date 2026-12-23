/**
 * /pay?url=: pay a 402 link (PAY10). Penny's pipeline fetches the link, decides, asks through the approval
 * sheet when needed, signs once with this browser's device key, retries, and shows what was bought: HTML in a
 * sandboxed iframe (scripts off), text as text, files as a download.
 *
 * Roadmap: R5.06 · Req: PAY4, PAY10
 */
import {
  activeDevice,
  formatUsdc,
  PennyError,
  type Approver,
  type Penny,
  type Receipt,
} from '@penny/core';
import { explorerTx, Money } from '@penny/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../app-context.js';
import { useApprover } from '../approver.js';
import { Notice, ProgressLedger, Tick } from '../components/Feedback.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { TestFunds } from '../components/TestFunds.js';
import { errorMessage } from '../lib/error-message.js';
import { readPaidContent, type PaidContent } from '../lib/paid-content.js';
import { onboardPath, parsePayTarget } from '../lib/pay-link.js';
import { paidHeadline, receiptOfVisit } from '../lib/paid-receipt.js';
import { useLocation } from '../lib/router.js';
import { getPenny } from '../penny.js';

type State =
  | { step: 'checking' }
  | { step: 'paying' }
  | { step: 'done'; content: PaidContent; receipt: Receipt | undefined }
  | { step: 'failed'; error: unknown };

export function Pay() {
  const raw = useLocation().searchParams.get('url');
  const target = parsePayTarget(raw, window.location.origin);
  if (target === undefined) {
    return (
      <Page
        title="Pay for a link"
        lead='This page pays a link. Open it from a "Pay with Penny" button on a site that charges for content.'
      >
        {raw !== null && (
          <Notice tone="danger" role="alert">
            That link isn't a web address Penny can pay.
          </Notice>
        )}
        <Link href="/" className="btn btn-secondary no-underline">
          Back to your wallet
        </Link>
      </Page>
    );
  }
  return <PayLink url={target.toString()} />;
}

function PayLink({ url }: { url: string }) {
  const { config, platform } = useApp();
  const penny = getPenny(config, platform);
  const queryClient = useQueryClient();
  // The pipeline has just read the cap to decide, so this comes from its 15 s cache.
  const remaining = useCallback(async () => {
    const device = await activeDevice(platform.store, 'web');
    if (device === undefined) return undefined;
    const usage = await penny.wallet.capUsage(device);
    return `${usage.estimated ? 'About ' : ''}${formatUsdc(usage.remaining)} USDC left today for this browser`;
  }, [penny, platform]);
  const { approver, sheet } = useApprover(remaining);
  const [state, setState] = useState<State>({ step: 'checking' });
  const ready = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await platform.store.wallet.get()) ?? null,
  });
  // Exactly one payment per visit (sign once per request, D15). The attempt lives in a ref, which survives
  // React re-running effects (StrictMode, remounts); each effect run only subscribes to its result.
  const attempt = useRef<{ key: string; result: Promise<State> } | null>(null);

  const contractId = ready.data?.contractId;
  useEffect(() => {
    if (contractId === undefined) return;
    const key = `${contractId} ${url}`;
    if (attempt.current?.key !== key) {
      const paying: Approver = {
        ask: async (req, decision) => {
          const answer = await approver.ask(req, decision);
          if (answer.approved) setState({ step: 'paying' });
          return answer;
        },
      };
      attempt.current = { key, result: payOnce(penny, url, paying) };
    }
    let current = true;
    void attempt.current.result.then((next) => {
      if (current) setState(next);
      // Balance, limit and history changed: other screens must not show what they read before.
      void queryClient.invalidateQueries();
    });
    return () => {
      current = false;
    };
  }, [contractId, url, penny, approver, queryClient]);

  const host = new URL(url).host;
  if (ready.isError) {
    return (
      <Page title={`Pay ${host}`}>
        <Notice tone="danger" role="alert">
          Penny couldn't open its storage on this device, so nothing was paid. Reload the page to
          try again.
        </Notice>
      </Page>
    );
  }
  if (ready.data === null) {
    return (
      <Page title={`Pay ${host}`} lead="You need a Penny wallet first.">
        <Link href={onboardPath(url)} className="btn btn-primary no-underline">
          Create a wallet
        </Link>
      </Page>
    );
  }

  const asking = sheet !== null;
  const headline =
    state.step === 'done' && state.receipt !== undefined
      ? paidHeadline(state.receipt.status)
      : undefined;
  const working = state.step === 'checking' || state.step === 'paying';
  return (
    <Page
      title={`Pay ${host}`}
      lead={<span className="font-mono text-fine break-all text-ink-3">{url}</span>}
    >
      {working && (
        <div className="card px-5 sm:px-6">
          {state.step === 'checking' && (
            <p role="status" className="sr-only">
              Checking the price…
            </p>
          )}
          {state.step === 'paying' && (
            <p role="status" className="sr-only">
              Paying… this takes a few seconds on testnet.
            </p>
          )}
          <ProgressLedger
            label="Payment progress"
            items={[
              {
                text: 'Check the price',
                state: state.step === 'checking' && !asking ? 'current' : 'done',
                detail: `Asking ${host} what this costs.`,
              },
              {
                text: 'Your approval',
                state: state.step === 'paying' ? 'done' : asking ? 'current' : 'next',
                detail: 'Penny is asking you before it pays.',
              },
              {
                text: 'Sign once and send',
                state: state.step === 'paying' ? 'current' : 'next',
                detail: 'Paying… this takes a few seconds on testnet.',
              },
              { text: 'Show what you bought', state: 'next' },
            ]}
          />
        </div>
      )}
      {state.step === 'failed' &&
        state.error instanceof PennyError &&
        state.error.code === 'USER_REJECTED' && (
          <div role="status" className="card animate-swap space-y-4 p-5 sm:p-6">
            <div className="space-y-1">
              <p className="text-lead font-semibold text-ink">You cancelled.</p>
              <p className="text-body text-ink-2">Nothing was paid.</p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-secondary"
            >
              Show the price again
            </button>
          </div>
        )}
      {state.step === 'failed' &&
        state.error instanceof PennyError &&
        state.error.code === 'SITE_MUTED' && (
          <div role="status" className="card animate-swap space-y-1 p-5 sm:p-6">
            <p className="text-lead font-semibold text-ink">
              Penny stopped asking this site for an hour.
            </p>
            <p className="text-body text-ink-2">
              You declined it 3 times. Nothing was paid. You can unmute it in{' '}
              <Link href="/settings" className="text-accent underline">
                Settings
              </Link>
              .
            </p>
          </div>
        )}
      {state.step === 'failed' &&
        state.error instanceof PennyError &&
        state.error.code === 'DEVICE_REVOKED' && (
          <div role="status" className="card animate-swap space-y-4 p-5 sm:p-6">
            <div className="space-y-1">
              <p className="text-lead font-semibold text-ink">This browser can't pay right now.</p>
              <p className="text-body text-ink-2">
                Its key is no longer connected to your wallet, so nothing was paid. Set it up again
                to get a new key and daily limit.
              </p>
            </div>
            <Link href={onboardPath(url)} className="btn btn-secondary no-underline">
              Set it up again
            </Link>
          </div>
        )}
      {state.step === 'failed' && !isQuiet(state.error) && (
        <Notice tone="danger" role="alert">
          {errorMessage(state.error).title}
          {errorMessage(state.error).detail !== undefined &&
            `: ${errorMessage(state.error).detail}`}
        </Notice>
      )}
      {state.step === 'failed' &&
        state.error instanceof PennyError &&
        state.error.code === 'INSUFFICIENT_FUNDS' &&
        contractId !== undefined && (
          <TestFunds
            contractId={contractId}
            label="Get test funds and try again"
            onFunded={() => window.location.reload()}
          />
        )}
      {state.step === 'done' && (
        <>
          {state.receipt !== undefined && headline !== undefined && (
            <div
              role="status"
              className="card animate-swap flex items-center gap-4 p-5 sm:gap-5 sm:p-6"
            >
              {headline.tone === 'positive' && <Tick className="size-10 shrink-0 text-positive" />}
              <div className="min-w-0 flex-1">
                <p
                  className={`text-lead font-semibold ${headline.tone === 'positive' ? 'text-positive' : 'text-caution'}`}
                >
                  {headline.title}{' '}
                  <span className="sr-only">{formatUsdc(state.receipt.amount)} USDC</span>
                </p>
                {headline.detail !== undefined && (
                  <p className="text-fine text-ink-2">{headline.detail}</p>
                )}
                <p className="text-fine text-ink-3">
                  to {state.receipt.displayDomain}
                  {state.receipt.txHash !== undefined && (
                    <>
                      {' · '}
                      <a
                        href={explorerTx(state.receipt.txHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-accent underline"
                      >
                        transaction
                      </a>
                    </>
                  )}
                </p>
              </div>
              <p
                aria-hidden="true"
                className="figure shrink-0 text-[1.75rem] leading-none text-ink"
              >
                <Money value={formatUsdc(state.receipt.amount)} />
              </p>
            </div>
          )}
          <Content content={state.content} host={host} />
        </>
      )}
      {sheet}
    </Page>
  );
}

/**
 * Outcomes the user chose (cancel), caused (muting by cancels), or did elsewhere (revoking this browser from
 * Devices): shown as status, not as errors.
 */
function isQuiet(error: unknown): boolean {
  return (
    error instanceof PennyError &&
    (error.code === 'USER_REJECTED' ||
      error.code === 'SITE_MUTED' ||
      error.code === 'DEVICE_REVOKED')
  );
}

async function payOnce(penny: Penny, url: string, approver: Approver): Promise<State> {
  const since = Date.now();
  try {
    const res = await penny.fetch(url, undefined, { approver, surface: 'web' });
    // After redirects, as the pipeline does (E9): the receipt names the site that was really paid.
    const finalUrl = res.url !== '' ? res.url : url;
    const content = await readPaidContent(res, finalUrl);
    const origin = new URL(finalUrl).origin;
    const receipt = receiptOfVisit(await penny.receipts.list({ origin }), { origin, since });
    return { step: 'done', content, receipt };
  } catch (error) {
    return { step: 'failed', error };
  }
}

function Content({ content, host }: { content: PaidContent; host: string }) {
  const [href, setHref] = useState<string>();
  useEffect(() => {
    if (content.kind !== 'file') return;
    const u = URL.createObjectURL(content.blob);
    setHref(u);
    return () => URL.revokeObjectURL(u);
  }, [content]);
  if (content.kind === 'html') {
    return (
      <figure className="animate-page-in space-y-2 [animation-delay:120ms]">
        <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 text-fine">
          <span className="font-semibold text-ink">From {host}</span>
          <span className="text-ink-3">The site's page, shown with scripts off</span>
        </figcaption>
        <iframe
          title="Paid content"
          sandbox=""
          srcDoc={content.html}
          className="h-[70vh] w-full rounded-card border border-rule bg-paper-raised"
        />
      </figure>
    );
  }
  if (content.kind === 'text') {
    return (
      <figure className="animate-page-in space-y-2 [animation-delay:120ms]">
        <figcaption className="text-fine font-semibold text-ink">From {host}</figcaption>
        <pre className="card overflow-auto p-5 font-mono text-fine whitespace-pre-wrap text-ink-2">
          {content.text}
        </pre>
      </figure>
    );
  }
  return href === undefined ? null : (
    <div className="card animate-page-in flex flex-col gap-4 p-5 [animation-delay:120ms] sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div className="min-w-0">
        <p className="text-fine text-ink-3">From {host}</p>
        <p className="truncate font-mono text-body text-ink">{content.filename}</p>
      </div>
      <a href={href} download={content.filename} className="btn btn-primary shrink-0 no-underline">
        Download
        <span className="sr-only"> {content.filename}</span>
      </a>
    </div>
  );
}
