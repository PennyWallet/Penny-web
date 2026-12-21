/**
 * Checks the Settings form: amounts typed by the user (e.g. "0.10") become base units with core's parseUsdc.
 * Both limits must be above zero and no higher than this browser's on-chain daily cap, which would make them
 * meaningless (the chain refuses anything over the cap anyway).
 *
 * Roadmap: R5.10 · Req: L6, L7
 */
import { formatUsdc, parseUsdc, type Amount } from '@penny/core';

export type SettingsInput = { autoPayLimit: string; siteBudget: string };
export type SettingsCheck =
  | { ok: true; autoPayLimit: Amount; siteBudget: Amount }
  | { ok: false; errors: Partial<Record<keyof SettingsInput, string>> };

function amount(raw: string, cap: Amount, allowZero: boolean): Amount | string {
  let v: Amount;
  try {
    v = parseUsdc(raw);
  } catch {
    return 'Enter an amount like 0.10 (up to 7 decimals).';
  }
  if (v < 0n || (!allowZero && v === 0n))
    return allowZero ? 'Must be 0 or more.' : 'Must be more than 0.';
  if (v > cap) return `Must be at most your daily limit, ${formatUsdc(cap)} USDC.`;
  return v;
}

export function checkSettings(input: SettingsInput, cap: Amount): SettingsCheck {
  // 0 auto-pay is allowed: it means "always ask".
  const autoPayLimit = amount(input.autoPayLimit, cap, true);
  const siteBudget = amount(input.siteBudget, cap, false);
  const errors: Partial<Record<keyof SettingsInput, string>> = {};
  if (typeof autoPayLimit === 'string') errors.autoPayLimit = autoPayLimit;
  if (typeof siteBudget === 'string') errors.siteBudget = siteBudget;
  if (typeof autoPayLimit === 'string' || typeof siteBudget === 'string')
    return { ok: false, errors };
  return { ok: true, autoPayLimit, siteBudget };
}
