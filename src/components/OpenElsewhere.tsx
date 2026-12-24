/**
 * "Use this wallet in another browser" (R5.14, Decision D26): makes a handoff link and QR code from this
 * browser's record of the wallet's creation. The link holds public facts only; the other browser verifies them
 * on-chain and asks for the passkey before it connects. No passkey prompt here.
 *
 * Roadmap: R5.14 · Req: W2
 */
import { handoffLink } from '@penny/core';
import { useMutation } from '@tanstack/react-query';
import { useApp } from '../app-context.js';
import { errorMessage } from '../lib/error-message.js';
import { passkeyWallet } from '../penny.js';
import { Notice } from './Feedback.js';
import { WalletLink } from './WalletLink.js';

export function OpenElsewhere() {
  const { config, platform } = useApp();
  const make = useMutation({
    mutationFn: async () =>
      handoffLink(config.pwaOrigin, await passkeyWallet(config, platform).exportHandoff()),
  });

  return (
    <section aria-labelledby="elsewhere-h" className="card">
      <div className="space-y-1 px-5 pt-4 sm:px-6">
        <h2 id="elsewhere-h" className="text-body font-semibold text-ink">
          Use this wallet in another browser
        </h2>
        <p className="text-fine text-ink-3">
          Scan the code with your phone, or open the link in the other browser. It needs the same
          passkey (synced, or on your phone). The link holds no secret: the other browser checks it
          on-chain and asks for your passkey.
        </p>
      </div>
      <div className="space-y-4 p-5 sm:p-6">
        {make.data === undefined ? (
          <button
            type="button"
            onClick={() => make.mutate()}
            disabled={make.isPending}
            className="btn btn-secondary w-full sm:w-auto"
          >
            {make.isPending ? 'Making the link…' : 'Make a link and QR code'}
          </button>
        ) : (
          <WalletLink
            link={make.data}
            alt="QR code of the link that opens this wallet in another browser"
          />
        )}
        {make.error !== null && (
          <Notice tone="danger" role="alert">
            {errorMessage(make.error).title}
            {errorMessage(make.error).detail !== undefined &&
              `: ${errorMessage(make.error).detail}`}
          </Notice>
        )}
      </div>
    </section>
  );
}
