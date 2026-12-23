/**
 * "Get test funds": POST {wallet} to the merchants faucet (2 USDC, one claim per wallet per 10 minutes).
 * The response is validated; a merchant-side message is shown as plain text only.
 *
 * Roadmap: R5.05 · Req: W4
 */
import { z } from 'zod';

const okSchema = z.object({
  ok: z.literal(true),
  amount: z.string().regex(/^\d+$/),
  tx: z.string(),
});
const errSchema = z.object({ error: z.string(), message: z.string().max(300) });

export type FaucetResult =
  { ok: true; amount: bigint; tx: string } | { ok: false; message: string };

export async function claimTestFunds(
  merchantsOrigin: string,
  wallet: string,
  fetchFn: typeof fetch = fetch,
): Promise<FaucetResult> {
  let res: Response;
  try {
    res = await fetchFn(new URL('/faucet', merchantsOrigin), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wallet }),
    });
  } catch {
    return {
      ok: false,
      message:
        'The demo server did not answer. Check your connection and try again. (Running Penny locally? Start it with `pnpm demo`.)',
    };
  }
  const body: unknown = await res.json().catch(() => undefined);
  const ok = okSchema.safeParse(body);
  if (res.ok && ok.success) return { ok: true, amount: BigInt(ok.data.amount), tx: ok.data.tx };
  const err = errSchema.safeParse(body);
  return {
    ok: false,
    message: err.success ? err.data.message : `The faucet answered ${res.status}.`,
  };
}
