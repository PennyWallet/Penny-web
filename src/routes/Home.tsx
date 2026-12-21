/**
 * Balance, address + QR, cap meter, recent payments, 'Get test funds'.
 * R5.01: knows whether this device has a wallet and sends new users to onboarding.
 *
 * Roadmap: R5.05 · Req: W3, W4, L3
 */
import { useQuery } from '@tanstack/react-query';
import { useApp } from '../app-context.js';
import { Link } from '../components/Link.js';
import { NotBuiltYet, Page } from '../components/Page.js';

export function Home() {
  const { platform } = useApp();
  // TanStack Query rejects `undefined` data, so "no wallet" is null.
  const wallet = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await platform.store.wallet.get()) ?? null,
  });

  if (wallet.isPending) return <Page title="Wallet">{null}</Page>;
  if (wallet.isError) {
    return (
      <Page title="Wallet">
        <p role="alert" className="text-red-700">
          Penny couldn't open its storage on this device.
        </p>
      </Page>
    );
  }
  if (wallet.data === null) {
    return (
      <Page title="Welcome to Penny">
        <p>
          Pay for articles, files and APIs with test USDC, within limits you set and the chain
          enforces.
        </p>
        <Link
          href="/onboard"
          className="inline-block rounded-lg bg-orange-700 px-4 py-2 font-medium text-white hover:bg-orange-800"
        >
          Create a wallet
        </Link>
      </Page>
    );
  }
  return (
    <Page title="Wallet">
      <p className="break-all font-mono text-sm">{wallet.data.contractId}</p>
      <NotBuiltYet task="R5.05" what="Balance, limits and recent payments will show here." />
    </Page>
  );
}
