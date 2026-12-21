/**
 * Pairing page: label, surface, cap and the matching code.
 *
 * Roadmap: R5.07 · Req: L2
 */
import { Link } from '../components/Link.js';
import { NotBuiltYet, Page } from '../components/Page.js';

export function Approve() {
  return (
    <Page
      title="Pair a device"
      lead="Your browser extension or the terminal app gets its own key and daily limit here, confirmed by your passkey."
    >
      <NotBuiltYet task="R5.07" what="Pair the extension or CLI with this wallet here." />
      <Link href="/devices" className="btn btn-secondary no-underline">
        See your devices
      </Link>
    </Page>
  );
}
