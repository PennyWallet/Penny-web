import { describe, expect, it } from 'vitest';
import { claimTestFunds } from './faucet.js';

const WALLET = 'CD6V3XROGIJSNCVNI2HHZK5MCEM26PV2YUZLP7GVI5TXYJUGUGG46DOP';
const answer = (status: number, body: unknown) => () =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('claimTestFunds', () => {
  it('posts {wallet} to /faucet and returns the amount as bigint', async () => {
    let sent: { url: string; body: unknown } | undefined;
    const fetchFn = ((url: URL, init: RequestInit) => {
      sent = { url: url.toString(), body: JSON.parse(String(init.body)) };
      return Promise.resolve(
        new Response(JSON.stringify({ ok: true, amount: '20000000', tx: 'abc' })),
      );
    }) as unknown as typeof fetch;
    expect(await claimTestFunds('http://localhost:8787', WALLET, fetchFn)).toEqual({
      ok: true,
      amount: 20_000_000n,
      tx: 'abc',
    });
    expect(sent).toEqual({ url: 'http://localhost:8787/faucet', body: { wallet: WALLET } });
  });

  it('passes the server message through for known errors', async () => {
    const r = await claimTestFunds(
      'http://localhost:8787',
      WALLET,
      answer(429, {
        error: 'rate_limited',
        message: 'Try again in 9 min.',
        retryAfterSeconds: 540,
      }) as never,
    );
    expect(r).toEqual({ ok: false, message: 'Try again in 9 min.' });
  });

  it('never trusts a malformed or non-JSON answer', async () => {
    expect(
      await claimTestFunds(
        'http://x',
        WALLET,
        answer(200, { ok: true, amount: '1.5', tx: 'a' }) as never,
      ),
    ).toEqual({
      ok: false,
      message: 'The faucet answered 200.',
    });
    const html = (() =>
      Promise.resolve(new Response('<html>', { status: 502 }))) as unknown as typeof fetch;
    expect(await claimTestFunds('http://x', WALLET, html)).toEqual({
      ok: false,
      message: 'The faucet answered 502.',
    });
    const down = (() => Promise.reject(new TypeError('fetch failed'))) as unknown as typeof fetch;
    expect((await claimTestFunds('http://x', WALLET, down)).ok).toBe(false);
  });
});
