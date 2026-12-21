/**
 * Unknown path.
 *
 * Roadmap: R5.01
 */
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';

export function NotFound() {
  return (
    <Page title="Page not found" lead="There's nothing at this address in Penny.">
      <Link href="/" className="btn btn-secondary no-underline">
        Back to your wallet
      </Link>
    </Page>
  );
}
