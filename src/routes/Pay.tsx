/**
 * /pay?url=: pay a 402 link (PAY10). Penny's pipeline fetches the link, decides, asks through the approval
 * sheet when needed, signs once with this browser's device key, retries, and shows what was bought: HTML in a
 * sandboxed iframe (scripts off), text as text, files as a download.
 *
 * Roadmap: R5.06 · Req: PAY4, PAY10
 */
import { formatUsdc, PennyError, type Approver, type Penny, type Receipt } from '@penny/core';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app-context.js';
import { useApprover } from '../approver.js';
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';
import { errorMessage } from '../lib/error-message.js';
import { explorerTx } from '../lib/explorer.js';
import { readPaidContent, type PaidContent } from '../lib/paid-content.js';
import { useLocation } from '../lib/router.js';
import { getPenny } from '../penny.js';

type State =
  | { step: 'checking' }
  | { step: 'paying' }
  | { step: 'done'; content: PaidContent; receipt: Receipt | undefined; status: number }
  | { step: 'failed'; error: unknown };

/** Only http(s) links; never javascript:, data: or the PWA itself. */
function parseTarget(raw: string | null): URL | null {
  if (raw === null) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

export function Pay() {
  const raw = useLocation().searchParams.get('url');
  const target = parseTarget(raw);
  if (target === null || target.origin === window.location.origin) {
    return (
      <Page title="Pay for a link">
        <p>This page pays a link. Open it from a "Pay with Penny" button.</p>
        {raw !== null && (
          <p role="alert" className="text-sm text-red-800">
            That link isn't a web address Penny can pay.
          </p>
        )}
      </Page>
    );
  }
  return <PayLink url={target.toString()} />;
}

function PayLink({ url }: { url: string }) {
  const { config, platform } = useApp();
  const penny = getPenny(config, platform);
  const { approver, sheet } = useApprover();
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
    });
    return () => {
      current = false;
    };
  }, [contractId, url, penny, approver]);

  const host = new URL(url).host;
  if (ready.data === null) {
    return (
      <Page title={`Pay ${host}`}>
        <p>You need a Penny wallet first.</p>
        <Link href="/onboard" className="text-orange-800 underline">
          Create a wallet
        </Link>
      </Page>
    );
  }

  return (
    <Page title={`Pay ${host}`}>
      <p className="break-all text-sm text-stone-500">{url}</p>
      {state.step === 'checking' && <p role="status">Checking the price…</p>}
      {state.step === 'paying' && <p role="status">Paying… this takes a few seconds on testnet.</p>}
      {state.step === 'failed' &&
        state.error instanceof PennyError &&
        state.error.code === 'USER_REJECTED' && (
          <div role="status" className="space-y-2 text-sm">
            <p>You cancelled. Nothing was paid.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="text-orange-800 underline"
            >
              Show the price again
            </button>
          </div>
        )}
      {state.step === 'failed' &&
        state.error instanceof PennyError &&
        state.error.code === 'SITE_MUTED' && (
          <p role="status" className="text-sm">
            You declined this site 3 times, so Penny stopped asking for an hour. Nothing was paid.
          </p>
        )}
      {state.step === 'failed' && !isQuiet(state.error) && (
        <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {errorMessage(state.error).title}
          {errorMessage(state.error).detail !== undefined &&
            `: ${errorMessage(state.error).detail}`}
        </p>
      )}
      {state.step === 'done' && (
        <>
          {state.receipt !== undefined && (
            <p role="status" className="text-sm text-emerald-800">
              Paid {formatUsdc(state.receipt.amount)} USDC
              {state.receipt.txHash !== undefined && (
                <>
                  {' · '}
                  <a
                    href={explorerTx(state.receipt.txHash)}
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
          <Content content={state.content} />
        </>
      )}
      {sheet}
    </Page>
  );
}

/** Outcomes the user chose (cancel) or caused (muting by cancels): shown as status, not as errors. */
function isQuiet(error: unknown): boolean {
  return (
    error instanceof PennyError && (error.code === 'USER_REJECTED' || error.code === 'SITE_MUTED')
  );
}

async function payOnce(penny: Penny, url: string, approver: Approver): Promise<State> {
  try {
    const res = await penny.fetch(url, undefined, { approver, surface: 'web' });
    const content = await readPaidContent(res, url);
    const [receipt] = await penny.receipts.list({ origin: new URL(url).origin, limit: 1 });
    return { step: 'done', content, receipt, status: res.status };
  } catch (error) {
    return { step: 'failed', error };
  }
}

function Content({ content }: { content: PaidContent }) {
  const [href, setHref] = useState<string>();
  useEffect(() => {
    if (content.kind !== 'file') return;
    const u = URL.createObjectURL(content.blob);
    setHref(u);
    return () => URL.revokeObjectURL(u);
  }, [content]);
  if (content.kind === 'html') {
    return (
      <iframe
        title="Paid content"
        sandbox=""
        srcDoc={content.html}
        className="h-[70vh] w-full rounded-xl border border-stone-200 bg-white"
      />
    );
  }
  if (content.kind === 'text') {
    return (
      <pre className="overflow-auto rounded-xl border border-stone-200 bg-white p-4 text-sm">
        {content.text}
      </pre>
    );
  }
  return href === undefined ? null : (
    <a
      href={href}
      download={content.filename}
      className="inline-block rounded-lg bg-orange-700 px-4 py-2 font-medium text-white hover:bg-orange-800"
    >
      Download {content.filename}
    </a>
  );
}
