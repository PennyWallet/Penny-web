import { PennyError } from '@penny/core';
import { describe, expect, it } from 'vitest';
import { errorMessage } from './error-message.js';

describe('errorMessage', () => {
  it('maps codes to the five messages', () => {
    expect(errorMessage(new PennyError('INSUFFICIENT_FUNDS')).title).toBe('Not enough money');
    expect(errorMessage(new PennyError('OVER_CAP')).title).toBe('Limit reached');
    expect(errorMessage(new PennyError('UNSUPPORTED_ASSET')).title).toBe(
      "This site can't be paid with Penny",
    );
    expect(errorMessage(new PennyError('EXPIRED')).title).toBe('Payment expired, try again');
    expect(errorMessage(new PennyError('NETWORK_ERROR', 'RPC down'))).toEqual({
      title: 'Something went wrong',
      detail: 'RPC down',
    });
  });

  it('never tells you to pay again when a site changed its price, because it could still take the first payment', () => {
    expect(errorMessage(new PennyError('PRICE_CHANGED', 'Penny stopped'))).toEqual({
      title: 'Something went wrong',
      detail: 'Penny stopped',
    });
  });

  it('handles non-Penny errors without throwing', () => {
    expect(errorMessage(new Error('boom'))).toEqual({
      title: 'Something went wrong',
      detail: 'boom',
    });
    expect(errorMessage('weird').title).toBe('Something went wrong');
  });
});
