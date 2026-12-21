/**
 * Sends `{contractId, ruleId}` back to the device that asked to pair (ARCHITECTURE.md §6.7). Only two kinds of
 * target are accepted: a Chrome extension ID (delivered with chrome.runtime.sendMessage; the extension allows
 * the PWA origin via externally_connectable), or the CLI's loopback server on this machine. Anything else is
 * refused, so a pairing link can't make the PWA post the wallet address to an arbitrary server. The device
 * still verifies the rule on-chain; this message is only a hint.
 *
 * Roadmap: R5.07 · Req: L2
 */
import type { PairingCallback } from '@penny/core';

export type CallbackTarget =
  { kind: 'extension'; extensionId: string } | { kind: 'loopback'; url: string } | { kind: 'none' };

const EXTENSION_ID = /^[a-p]{32}$/;
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** Parses the `cb` field of a pairing link. `undefined` means print mode (the user pastes the result). */
export function callbackTarget(cb: string | undefined): CallbackTarget | null {
  if (cb === undefined) return { kind: 'none' };
  if (EXTENSION_ID.test(cb)) return { kind: 'extension', extensionId: cb };
  let url: URL;
  try {
    url = new URL(cb);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' || !LOOPBACK_HOSTS.has(url.hostname) || url.port === '') return null;
  if (url.username !== '' || url.password !== '' || url.search !== '' || url.hash !== '')
    return null;
  return { kind: 'loopback', url: url.toString() };
}

interface ChromeRuntime {
  sendMessage(extensionId: string, message: unknown, callback?: (response: unknown) => void): void;
  lastError?: { message?: string };
}

export async function sendCallback(
  target: CallbackTarget,
  payload: PairingCallback,
  deps: { fetch: typeof fetch; runtime: ChromeRuntime | undefined } = {
    fetch: (i, init) => fetch(i, init),
    runtime: (globalThis as { chrome?: { runtime?: ChromeRuntime } }).chrome?.runtime,
  },
): Promise<'sent' | 'manual'> {
  if (target.kind === 'none') return 'manual';
  if (target.kind === 'loopback') {
    const res = await deps.fetch(target.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`The terminal app answered ${res.status}`);
    return 'sent';
  }
  const runtime = deps.runtime;
  if (runtime === undefined) return 'manual'; // not Chrome, or the extension isn't installed
  await new Promise<void>((resolve, reject) => {
    runtime.sendMessage(target.extensionId, { type: 'penny/paired', ...payload }, (response) => {
      const err = runtime.lastError;
      if (err !== undefined) reject(new Error(err.message ?? 'The extension did not answer'));
      // The extension checks the rule on-chain and says if it didn't match; then the user copies it over.
      else if (
        typeof response === 'object' &&
        response !== null &&
        (response as { ok?: unknown }).ok === false
      ) {
        const reason = (response as { reason?: unknown }).reason;
        reject(
          new Error(
            `The extension refused it: ${typeof reason === 'string' ? reason : 'no reason'}`,
          ),
        );
      } else resolve();
    });
  });
  return 'sent';
}
