/**
 * Pay links inside the app: which URLs /pay accepts, and how onboarding remembers the one a new visitor came for,
 * so someone who scans a shop's QR code without a wallet gets back to what they wanted to buy.
 *
 * Roadmap: R5.06, R9.25 · Req: PAY10
 */

/** Only http(s) links; never javascript:, data: or the PWA itself. */
export function parsePayTarget(raw: string | null, ownOrigin: string): URL | undefined {
  if (raw === null) return undefined;
  try {
    const url = new URL(raw);
    const web = url.protocol === 'http:' || url.protocol === 'https:';
    return web && url.origin !== ownOrigin ? url : undefined;
  } catch {
    return undefined;
  }
}

export function payPath(target: string): string {
  return `/pay?url=${encodeURIComponent(target)}`;
}

/** Onboarding that returns to this payment when it's done. */
export function onboardPath(target: string): string {
  return `/onboard?pay=${encodeURIComponent(target)}`;
}
