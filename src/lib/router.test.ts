import { describe, expect, it } from 'vitest';
import { matchRoute, ROUTES } from './router.js';

describe('matchRoute', () => {
  it('matches every route, with or without a trailing slash', () => {
    for (const r of ROUTES) {
      expect(matchRoute(r)).toBe(r);
      if (r !== '/') expect(matchRoute(`${r}/`)).toBe(r);
    }
  });

  it('returns undefined for unknown or nested paths', () => {
    expect(matchRoute('/nope')).toBeUndefined();
    expect(matchRoute('/pay/extra')).toBeUndefined();
    expect(matchRoute('/PAY')).toBeUndefined();
  });
});
