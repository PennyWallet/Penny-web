/**
 * A link that opens this wallet somewhere else, as a QR code and as text to copy. Used for the handoff (D26) and
 * for a backup passkey's recovery link (D36). Public facts only, no secret.
 *
 * Roadmap: R5.14, R8.03 · Req: W2, W6
 */
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { useState } from 'react';

export function WalletLink({ link, alt }: { link: string; alt: string }) {
  const [copied, setCopied] = useState(false);
  const qr = useQuery({
    queryKey: ['qr', link],
    queryFn: () => QRCode.toDataURL(link, { margin: 1, width: 224 }),
  });
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
      {qr.data !== undefined && (
        <img
          src={qr.data}
          width={224}
          height={224}
          alt={alt}
          className="size-56 shrink-0 rounded-md border border-rule bg-white"
        />
      )}
      <div className="min-w-0 space-y-3">
        <p className="font-mono text-fine break-all text-ink-2">{link}</p>
        <button type="button" onClick={() => void copy()} className="btn btn-quiet -ml-2 text-fine">
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
    </div>
  );
}
