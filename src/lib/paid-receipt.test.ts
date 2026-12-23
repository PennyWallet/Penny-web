import type { Receipt } from '@penny/core';
import { describe, expect, it } from 'vitest';
import { paidHeadline, receiptOfVisit } from './paid-receipt.js';

const receipt = (id: string, origin: string, createdAt: number): Receipt => ({
  id,
  status: 'settled',
  protocol: 'x402',
  origin,
  displayDomain: 'shop.test',
  resourcePath: '/a',
  asset: { code: 'USDC', contract: 'C' },
  amount: 1n,
  payTo: 'G',
  deviceId: 'd',
  surface: 'web',
  createdAt,
});

describe('receiptOfVisit', () => {
  const visit = { origin: 'https://shop.test', since: 100 };
  it('never shows an older payment for a link that turned out to be free', () => {
    expect(receiptOfVisit([receipt('old', 'https://shop.test', 99)], visit)).toBeUndefined();
  });
  it('takes the newest receipt of this visit, for this origin only', () => {
    const found = receiptOfVisit(
      [
        receipt('first', 'https://shop.test', 100),
        receipt('second', 'https://shop.test', 120),
        receipt('other', 'https://other.test', 130),
      ],
      visit,
    );
    expect(found?.id).toBe('second');
  });
});

describe('paidHeadline', () => {
  it('says plain "Paid" only for a settled payment', () => {
    expect(paidHeadline('settled')).toEqual({ tone: 'positive', title: 'Paid' });
    expect(paidHeadline('paid_not_delivered').title).toBe('Paid, not delivered');
    expect(paidHeadline('unknown')).toMatchObject({ tone: 'caution', title: 'Payment sent' });
  });
});
