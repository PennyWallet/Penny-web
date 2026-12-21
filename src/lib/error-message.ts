/**
 * The five user-facing messages (ARCHITECTURE.md §8.1, O7). Codes stay internal; details only for the fifth.
 *
 * Roadmap: R5.03
 */
import { PennyError } from '@penny/core';

export function errorMessage(err: unknown): { title: string; detail?: string } {
  if (!(err instanceof PennyError)) {
    return err instanceof Error
      ? { title: 'Something went wrong', detail: err.message }
      : { title: 'Something went wrong' };
  }
  switch (err.code) {
    case 'INSUFFICIENT_FUNDS':
      return { title: 'Not enough money' };
    case 'OVER_CAP':
    case 'SITE_BUDGET_EXCEEDED':
      return { title: 'Limit reached' };
    case 'UNSUPPORTED_PROTOCOL':
    case 'NO_COMPATIBLE_OPTION':
    case 'UNSUPPORTED_ASSET':
    case 'WRONG_NETWORK':
    case 'UNSUPPORTED_METHOD':
      return { title: "This site can't be paid with Penny" };
    case 'EXPIRED':
    case 'PRICE_CHANGED':
      return { title: 'Payment expired, try again' };
    default:
      return { title: 'Something went wrong', detail: err.message };
  }
}
