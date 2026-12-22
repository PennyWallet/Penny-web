/**
 * "Use this wallet in another browser" (R5.14, Decision D26): makes a handoff link and QR code from this
 * browser's record of the wallet's creation. The link holds public facts only; the other browser verifies them
 * on-chain and asks for the passkey before it connects. No passkey prompt here.
 *
 * Roadmap: R5.14 · Req: W2
 */
import { handoffLink } from '@penny/core';
import { useMutation } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { useState } from 'react';
import { useApp } from '../app-context.js';
import { errorMessage } from '../lib/error-message.js';
import { passkeyWallet } from '../penny.js';
import { Notice } from './Feedback.js';

export function OpenElsewhere() {
  const { config, platform } = useApp();
  const [copied, setCopied] = useState(false);
  const make = useMutation({
    mutationFn: async () => {
      const link = handoffLink(
        config.pwaOrigin,
        await passkeyWallet(config, platform).exportHandoff(),
      );
      return { link, qr: await QRCode.toDataURL(link, { margin: 1, width: 224 }) };
    },
  });
  const copy = async (link: string) => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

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
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <img
              src={make.data.qr}
              width={224}
              height={224}
              alt="QR code of the link that opens this wallet in another browser"
              className="size-56 shrink-0 rounded-md border border-rule bg-white"
            />
            <div className="min-w-0 space-y-3">
              <p className="font-mono text-fine break-all text-ink-2">{make.data.link}</p>
              <button
                type="button"
                onClick={() => void copy(make.data.link)}
                className="btn btn-quiet -ml-2 text-fine"
              >
                {copied ? 'Copied' : 'Copy link'}
              </button>
            </div>
          </div>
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
