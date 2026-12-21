/**
 * Create or connect a wallet with a passkey; backup-passkey warning.
 *
 * Roadmap: R5.03, R5.04 · Req: W1, W2, W5, L1
 */
import { NotBuiltYet, Page } from '../components/Page.js';

export function Onboard() {
  return (
    <Page title="Create your wallet">
      <NotBuiltYet task="R5.03" what="You'll create a passkey-protected wallet here." />
    </Page>
  );
}
