import { describe, expect, it } from 'vitest';
import { checkSettings } from './settings-form.js';

const CAP = 50_000_000n; // 5 USDC

describe('checkSettings', () => {
  it('parses decimals into base units', () => {
    expect(checkSettings({ autoPayLimit: '0.10', siteBudget: '1' }, CAP)).toEqual({
      ok: true,
      autoPayLimit: 1_000_000n,
      siteBudget: 10_000_000n,
    });
  });

  it('allows auto-pay 0 (always ask) but not a 0 site budget', () => {
    expect(checkSettings({ autoPayLimit: '0', siteBudget: '0.5' }, CAP).ok).toBe(true);
    const r = checkSettings({ autoPayLimit: '0', siteBudget: '0' }, CAP);
    expect(r.ok === false && r.errors.siteBudget).toBe('Must be more than 0.');
  });

  it('caps both at the daily limit: equal is fine, one base unit more is not', () => {
    expect(checkSettings({ autoPayLimit: '5', siteBudget: '5' }, CAP).ok).toBe(true);
    const r = checkSettings({ autoPayLimit: '5.0000001', siteBudget: '5.0000001' }, CAP);
    expect(r).toEqual({
      ok: false,
      errors: {
        autoPayLimit: 'Must be at most your daily limit, 5.00 USDC.',
        siteBudget: 'Must be at most your daily limit, 5.00 USDC.',
      },
    });
  });

  it('rejects junk, negatives and too many decimals', () => {
    for (const bad of ['', 'abc', '-1', '0.12345678', '1e3', '1,5']) {
      const r = checkSettings({ autoPayLimit: bad, siteBudget: '1' }, CAP);
      expect(r.ok, bad).toBe(false);
    }
  });

  it('handles very large input without floats', () => {
    const r = checkSettings({ autoPayLimit: '99999999999999999999', siteBudget: '1' }, CAP);
    expect(r.ok).toBe(false);
  });
});
