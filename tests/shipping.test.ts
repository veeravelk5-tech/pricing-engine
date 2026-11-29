import { describe, expect, it } from 'vitest';
import { PricingError } from '../src/errors';
import { shippingCost } from '../src/rules/shipping';

describe('domestic shipping - free at 50.00 or more AFTER discounts', () => {
  it.each([
    ['0.00', 0, 499],
    ['49.99 (just below)', 4999, 499],
    ['50.00 (boundary)', 5000, 0],
    ['50.01 (just above)', 5001, 0],
    ['500.00', 50000, 0],
  ])('discounted subtotal %s -> %d cents', (_label, discounted, expected) => {
    expect(shippingCost(discounted, 'domestic')).toBe(expected);
  });

  it('defaults to domestic', () => {
    expect(shippingCost(4999)).toBe(499);
    expect(shippingCost(5000)).toBe(0);
  });
});

describe('international shipping - always 14.99, no free-shipping threshold', () => {
  it.each([0, 4999, 5000, 5001, 1_000_000])('discounted subtotal %d cents -> 1499', (discounted) => {
    expect(shippingCost(discounted, 'international')).toBe(1499);
  });
});

describe('destination validation', () => {
  it.each(['Domestic', 'INTERNATIONAL', 'mars', '', null, 3, {}])('rejects %j', (destination) => {
    try {
      shippingCost(5000, destination);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(PricingError);
      expect((error as PricingError).code).toBe('UNKNOWN_DESTINATION');
    }
  });

  it('gives a clear message', () => {
    expect(() => shippingCost(5000, 'mars')).toThrow(
      'Unknown destination: "mars" (expected domestic or international)',
    );
  });
});
