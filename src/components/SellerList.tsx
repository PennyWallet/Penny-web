/**
 * The sellers a device may pay. The full address is always shown: it is what the chain checks, and the name next to
 * it is only what the device said. The sellers share the device's daily limit equally, and that is on-chain too (D48).
 *
 * Roadmap: R8.01, R9.77 · Req: L8
 */
import { formatUsdc, sellerShare, type ApprovedSeller } from '@penny/core';

export function SellerList({
  sellers,
  dailyLimit,
}: {
  sellers: readonly ApprovedSeller[];
  /** The device's limit, before it is shared. */
  dailyLimit: bigint;
}) {
  const each = formatUsdc(sellerShare(dailyLimit, sellers.length));
  return (
    <ul className="divide-y divide-rule rounded-control border border-rule">
      {sellers.map((s) => (
        <li key={s.address} className="space-y-0.5 px-4 py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <p className="font-medium break-all">{s.name}</p>
            <p className="text-fine text-ink-2">up to {each} USDC a day</p>
          </div>
          <p className="font-mono text-fine break-all text-ink-2">{s.address}</p>
        </li>
      ))}
    </ul>
  );
}
