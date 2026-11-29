import { describe, expect, it } from 'vitest';
import { PricingError } from '../src/errors';
import { couponDiscount } from '../src/rules/coupon';

describe('SAVE10 - 10% off subtotals of 30.00 or more', () => {
  it.each([
    ['just below threshold (29.99)', 2999, 0],
    ['exactly at threshold (30.00)', 3000, 300],
    ['just above threshold (30.01)', 3001, 300], // 300.1 -> 300
    ['well above threshold (60.00)', 6000, 600],
    ['half-cent rounds up (30.05 -> 3.005 -> 3.01)', 3005, 301],
    ['zero subtotal', 0, 0],
  ])('%s', (_label, subtotalCents, expected) => {
    expect(couponDiscount(subtotalCents, 'SAVE10')).toBe(expected);
  });
});

describe('FLAT5 - 5.00 off any subtotal above 5.00', () => {
  it.each([
    ['below threshold (4.99)', 499, 0],
    ['exactly 5.00 is NOT above 5.00', 500, 0],
    ['just above (5.01)', 501, 500],
    ['large subtotal', 100000, 500],
    ['zero subtotal', 0, 0],
  ])('%s', (_label, subtotalCents, expected) => {
    expect(couponDiscount(subtotalCents, 'FLAT5')).toBe(expected);
  });

  it('never discounts more than the subtotal (5.01 -> 0.01 remains)', () => {
    expect(501 - couponDiscount(501, 'FLAT5')).toBe(1);
  });
});

describe('coupon code matching', () => {
  it.each(['save10', 'Save10', '  SAVE10  ', '\tsave10\n'])(
    'is case-insensitive and trims whitespace: %j',
    (code) => {
      expect(couponDiscount(6000, code)).toBe(600);
    },
  );

  it('applies no discount when there is no coupon', () => {
    expect(couponDiscount(6000, undefined)).toBe(0);
    expect(couponDiscount(6000)).toBe(0);
  });

  it.each(['SAVE20', 'SAVE 10', 'FLAT50', '', '   ', 'SAVE10FLAT5', '__proto__', 'constructor'])(
    'rejects unknown code %j instead of ignoring it',
    (code) => {
      expect(() => couponDiscount(6000, code)).toThrow(PricingError);
      try {
        couponDiscount(6000, code);
      } catch (error) {
        expect((error as PricingError).code).toBe('UNKNOWN_COUPON');
      }
    },
  );

  it('gives a clear message for an unknown code', () => {
    expect(() => couponDiscount(6000, 'BOGUS')).toThrow('Unknown coupon code: "BOGUS"');
  });

  it.each([null, 10, true, {}, ['SAVE10']])('rejects non-string coupon %j', (code) => {
    try {
      couponDiscount(6000, code);
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(PricingError);
      expect((error as PricingError).code).toBe('INVALID_INPUT');
    }
  });

  it('rejects overlong garbage without echoing all of it', () => {
    try {
      couponDiscount(6000, 'X'.repeat(10_000));
      throw new Error('should have thrown');
    } catch (error) {
      expect((error as PricingError).message.length).toBeLessThan(100);
    }
  });
});
