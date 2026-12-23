import { describe, expect, it } from 'vitest';
import { onboardPath, parsePayTarget, payPath } from './pay-link.js';

const OWN = 'https://wallet.example';
const ITEM = 'https://shop.example/article/a?x=1&y=2#part';

describe('pay links', () => {
  it('the item survives the detour through onboarding, query and fragment included', () => {
    const kept = new URL(onboardPath(ITEM), OWN).searchParams.get('pay');
    expect(parsePayTarget(kept, OWN)?.toString()).toBe(ITEM);
    expect(new URL(payPath(ITEM), OWN).searchParams.get('url')).toBe(ITEM);
  });

  it('refuses anything that is not another web site', () => {
    for (const raw of [null, '', 'nope', 'javascript:alert(1)', 'data:text/html,x', `${OWN}/pay`]) {
      expect(parsePayTarget(raw, OWN), String(raw)).toBeUndefined();
    }
  });
});
