/**
 * "Get test funds" with its waiting and error states: asks the demo faucet for test USDC, then calls `onFunded`.
 *
 * Roadmap: R5.05, R9.25 · Req: W4
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApp } from '../app-context.js';
import { claimTestFunds } from '../lib/faucet.js';
import { getPenny } from '../penny.js';

export function TestFunds({
  contractId,
  label,
  onFunded,
}: {
  contractId: string;
  label: string;
  onFunded: () => void;
}) {
  const { config, platform } = useApp();
  const queryClient = useQueryClient();
  const claim = useMutation({
    mutationFn: () => claimTestFunds(config.merchantsOrigin, contractId),
    onSuccess: (r) => {
      if (!r.ok) return;
      getPenny(config, platform).wallet.invalidate();
      void queryClient.invalidateQueries({ queryKey: ['balance'] });
      onFunded();
    },
  });
  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => claim.mutate()}
        disabled={claim.isPending}
        className="btn btn-primary w-full sm:w-auto"
      >
        {claim.isPending ? 'Sending test USDC…' : label}
      </button>
      {claim.data?.ok === false && (
        <p role="alert" className="animate-swap text-fine text-danger">
          {claim.data.message}
        </p>
      )}
    </div>
  );
}
