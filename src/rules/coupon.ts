import { PricingError } from '../errors';
import { percentOf } from '../money';
import type { Cents } from '../types';

export const SAVE10_MIN_SUBTOTAL: Cents = 3000; // 30.00, inclusive
export const SAVE10_PERCENT = 10;
export const FLAT5_MIN_SUBTOTAL_EXCLUSIVE: Cents = 500; // must be strictly above 5.00
export const FLAT5_AMOUNT: Cents = 500;

/**
 * Discount in cents for a coupon applied to the subtotal.
 * - `undefined` means "no coupon" -> 0.
 * - Codes are trimmed and upper-cased; unknown codes are rejected, never ignored.
 * - A known coupon whose threshold is not met yields 0.
 * Only one coupon can be passed, so "one coupon per order" holds by construction.
 */
export function couponDiscount(subtotalCents: Cents, coupon?: unknown): Cents {
  if (coupon === undefined) return 0;
  if (typeof coupon !== 'string') {
    throw new PricingError('INVALID_INPUT', 'coupon must be a string when provided');
  }
  const code = coupon.trim().toUpperCase();
  switch (code) {
    case 'SAVE10':
      return subtotalCents >= SAVE10_MIN_SUBTOTAL ? percentOf(subtotalCents, SAVE10_PERCENT) : 0;
    case 'FLAT5':
      return subtotalCents > FLAT5_MIN_SUBTOTAL_EXCLUSIVE ? FLAT5_AMOUNT : 0;
    default:
      throw new PricingError('UNKNOWN_COUPON', `Unknown coupon code: ${JSON.stringify(code.slice(0, 32))}`);
  }
}
