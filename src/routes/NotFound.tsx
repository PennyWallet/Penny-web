/**
 * Unknown path.
 *
 * Roadmap: R5.01
 */
import { Link } from '../components/Link.js';
import { Page } from '../components/Page.js';

export function NotFound() {
  return (
    <Page title="Page not found">
      <Link href="/" className="text-orange-800 underline">
        Back to your wallet
      </Link>
    </Page>
  );
}
