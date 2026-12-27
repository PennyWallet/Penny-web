/**
 * The sellers a device may pay. The full address is always shown: it is what the chain checks, and the name next to
 * it is only what the device said.
 *
 * Roadmap: R8.01 · Req: L8
 */
import type { ApprovedSeller } from '@penny/core';

export function SellerList({ sellers }: { sellers: readonly ApprovedSeller[] }) {
  return (
    <ul className="divide-y divide-rule rounded-control border border-rule">
      {sellers.map((s) => (
        <li key={s.address} className="space-y-0.5 px-4 py-3">
          <p className="font-medium break-all">{s.name}</p>
          <p className="font-mono text-fine break-all text-ink-2">{s.address}</p>
        </li>
      ))}
    </ul>
  );
}
