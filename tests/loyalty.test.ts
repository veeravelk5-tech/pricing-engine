import { describe, expect, it } from 'vitest';
import { PricingError } from '../src/errors';
import { loyaltyDiscount } from '../src/rules/loyalty';

describe('loyalty discount (applied to the amount AFTER the coupon)', () => {
  it.each([
    ['none', 6000, 0],
    ['silver', 6000, 300], // 5%
    ['gold', 6000, 600], // 10%
    ['silver', 5400, 270],
    ['gold', 5400, 540],
    ['silver', 5500, 275],
    ['silver', 5130, 257], // 256.5 -> 257 (half-up)
    ['gold', 0, 0],
    ['silver', 0, 0],
  ] as const)('%s on %d cents -> %d cents off', (tier, amount, expected) => {
    expect(loyaltyDiscount(amount, tier)).toBe(expected);
  });

  it('defaults to no discount when the tier is omitted', () => {
    expect(loyaltyDiscount(6000)).toBe(0);
    expect(loyaltyDiscount(6000, undefined)).toBe(0);
  });

  it.each(['platinum', 'GOLD', 'Silver', '', 'constructor', '__proto__', 'toString', null, 5, {}])(
    'rejects unknown tier %j',
    (tier) => {
      try {
        loyaltyDiscount(6000, tier);
        throw new Error('should have thrown');
      } catch (error) {
        expect(error).toBeInstanceOf(PricingError);
        expect((error as PricingError).code).toBe('UNKNOWN_LOYALTY_TIER');
      }
    },
  );

  it('gives a clear message for an unknown tier', () => {
    expect(() => loyaltyDiscount(100, 'platinum')).toThrow(
      'Unknown loyalty tier: "platinum" (expected none, silver or gold)',
    );
  });
});
