/**
 * /pay?url=: pay a 402 link with the PWA approver and show the paid content.
 * R5.01: reads and shows the link target; paying arrives in R5.06.
 *
 * Roadmap: R5.06 · Req: PAY10
 */
import { NotBuiltYet, Page } from '../components/Page.js';
import { useLocation } from '../lib/router.js';

export function Pay() {
  const target = useLocation().searchParams.get('url');
  return (
    <Page title="Pay for a link">
      {target === null ? (
        <p>This page pays a link. Open it from a "Pay with Penny" button.</p>
      ) : (
        <p>
          Link: <span className="break-all font-mono text-sm">{target}</span>
        </p>
      )}
      <NotBuiltYet task="R5.06" what="Penny will ask before paying, then show what you bought." />
    </Page>
  );
}
