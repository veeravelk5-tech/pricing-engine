import { PricingError } from '../errors';
import { percentOf } from '../money';
import type { Cents, LoyaltyTier } from '../types';

const LOYALTY_PERCENT: Readonly<Record<LoyaltyTier, number>> = {
  none: 0,
  silver: 5,
  gold: 10,
};

/**
 * Loyalty discount in cents on `amountCents` (the subtotal after the coupon).
 * `Object.hasOwn` stops inherited keys such as "constructor" being accepted as tiers.
 */
export function loyaltyDiscount(amountCents: Cents, tier: unknown = 'none'): Cents {
  if (typeof tier !== 'string' || !Object.hasOwn(LOYALTY_PERCENT, tier)) {
    throw new PricingError(
      'UNKNOWN_LOYALTY_TIER',
      `Unknown loyalty tier: ${JSON.stringify(String(tier).slice(0, 32))} (expected none, silver or gold)`,
    );
  }
  return percentOf(amountCents, LOYALTY_PERCENT[tier as LoyaltyTier]);
}
