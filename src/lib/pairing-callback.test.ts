import { describe, expect, it, vi } from 'vitest';
import { callbackTarget, sendCallback } from './pairing-callback.js';

const PAYLOAD = {
  contractId: 'CD6V3XROGIJSNCVNI2HHZK5MCEM26PV2YUZLP7GVI5TXYJUGUGG46DOP',
  ruleId: 4,
};
const EXT = 'abcdefghijklmnopabcdefghijklmnop';

describe('callbackTarget', () => {
  it('accepts an extension ID, a loopback URL with a port, or nothing (print mode)', () => {
    expect(callbackTarget(EXT)).toEqual({ kind: 'extension', extensionId: EXT });
    expect(callbackTarget('http://127.0.0.1:53111/callback')).toEqual({
      kind: 'loopback',
      url: 'http://127.0.0.1:53111/callback',
    });
    expect(callbackTarget('http://localhost:4000/cb')?.kind).toBe('loopback');
    expect(callbackTarget('http://[::1]:4000/cb')?.kind).toBe('loopback');
    expect(callbackTarget(undefined)).toEqual({ kind: 'none' });
  });

  it('refuses anything that could send the wallet address elsewhere', () => {
    for (const bad of [
      'https://evil.example/collect',
      'http://evil.example:80/x',
      'http://127.0.0.1/no-port',
      'https://127.0.0.1:4000/cb',
      'http://user:pw@127.0.0.1:4000/cb',
      'http://127.0.0.1:4000/cb?x=1',
      'http://127.0.0.1.evil.example:4000/',
      'javascript:alert(1)',
      'ABCDEFGHIJKLMNOPABCDEFGHIJKLMNOP',
      'abcdefghijklmnopqrstuvwxyzabcdef',
      '',
    ]) {
      expect(callbackTarget(bad), bad).toBeNull();
    }
  });
});

describe('sendCallback', () => {
  it('posts JSON to the loopback server', async () => {
    const fetchFn = vi.fn(() => Promise.resolve(new Response('ok')));
    const out = await sendCallback({ kind: 'loopback', url: 'http://127.0.0.1:5000/cb' }, PAYLOAD, {
      fetch: fetchFn as unknown as typeof fetch,
      runtime: undefined,
    });
    expect(out).toBe('sent');
    expect(fetchFn).toHaveBeenCalledWith('http://127.0.0.1:5000/cb', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(PAYLOAD),
    });
  });

  it('messages the extension, and falls back to manual when there is no runtime', async () => {
    const sendMessage = vi.fn((_id: string, _m: unknown, cb?: (r: unknown) => void) =>
      cb?.(undefined),
    );
    const runtime = { sendMessage };
    expect(
      await sendCallback({ kind: 'extension', extensionId: EXT }, PAYLOAD, { fetch, runtime }),
    ).toBe('sent');
    expect(sendMessage.mock.calls[0]?.slice(0, 2)).toEqual([
      EXT,
      { type: 'penny/paired', ...PAYLOAD },
    ]);
    expect(
      await sendCallback({ kind: 'extension', extensionId: EXT }, PAYLOAD, {
        fetch,
        runtime: undefined,
      }),
    ).toBe('manual');
    expect(await sendCallback({ kind: 'none' }, PAYLOAD)).toBe('manual');
  });

  it('reports an extension error and a failed loopback answer', async () => {
    const runtime = {
      lastError: { message: 'Could not establish connection' },
      sendMessage: (_id: string, _m: unknown, cb?: (r: unknown) => void) => cb?.(undefined),
    };
    await expect(
      sendCallback({ kind: 'extension', extensionId: EXT }, PAYLOAD, { fetch, runtime }),
    ).rejects.toThrow('Could not establish connection');
    const refusing = {
      sendMessage: (_id: string, _m: unknown, cb?: (r: unknown) => void) =>
        cb?.({ ok: false, reason: 'rule not found' }),
    };
    await expect(
      sendCallback({ kind: 'extension', extensionId: EXT }, PAYLOAD, { fetch, runtime: refusing }),
    ).rejects.toThrow('rule not found');
    const fetch500 = (() =>
      Promise.resolve(new Response('', { status: 500 }))) as unknown as typeof fetch;
    await expect(
      sendCallback({ kind: 'loopback', url: 'http://127.0.0.1:5000/cb' }, PAYLOAD, {
        fetch: fetch500,
        runtime: undefined,
      }),
    ).rejects.toThrow('500');
  });
});
