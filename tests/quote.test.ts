import { describe, expect, it } from 'vitest';
import { PricingError } from '../src/errors';
import { quote } from '../src/quote';
import type { Cart, CouponCode, Destination, LoyaltyTier } from '../src/types';

const untyped = (value: unknown): Cart => value as Cart;

function errorOf(fn: () => unknown): PricingError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(PricingError);
    return error as PricingError;
  }
  throw new Error('expected the function to throw');
}

// ---------------------------------------------------------------------------
// Decision table (docs/test-design.md, section 4.1). Cart: one item, 60.00.
// Each row id (D01-D18) is a column of the decision table.
// ---------------------------------------------------------------------------
type Row = [
  id: string,
  coupon: CouponCode | undefined,
  loyalty: LoyaltyTier,
  destination: Destination,
  couponOff: number,
  loyaltyOff: number,
  shipping: number,
  tax: number,
  total: number,
];

const decisionTable: Row[] = [
  ['D01', undefined, 'none', 'domestic', 0, 0, 0, 10.8, 70.8],
  ['D02', undefined, 'none', 'international', 0, 0, 14.99, 10.8, 85.79],
  ['D03', undefined, 'silver', 'domestic', 0, 3, 0, 10.26, 67.26],
  ['D04', undefined, 'silver', 'international', 0, 3, 14.99, 10.26, 82.25],
  ['D05', undefined, 'gold', 'domestic', 0, 6, 0, 9.72, 63.72],
  ['D06', undefined, 'gold', 'international', 0, 6, 14.99, 9.72, 78.71],
  ['D07', 'SAVE10', 'none', 'domestic', 6, 0, 0, 9.72, 63.72],
  ['D08', 'SAVE10', 'none', 'international', 6, 0, 14.99, 9.72, 78.71],
  ['D09', 'SAVE10', 'silver', 'domestic', 6, 2.7, 0, 9.23, 60.53],
  ['D10', 'SAVE10', 'silver', 'international', 6, 2.7, 14.99, 9.23, 75.52],
  ['D11', 'SAVE10', 'gold', 'domestic', 6, 5.4, 4.99, 8.75, 62.34],
  ['D12', 'SAVE10', 'gold', 'international', 6, 5.4, 14.99, 8.75, 72.34],
  ['D13', 'FLAT5', 'none', 'domestic', 5, 0, 0, 9.9, 64.9],
  ['D14', 'FLAT5', 'none', 'international', 5, 0, 14.99, 9.9, 79.89],
  ['D15', 'FLAT5', 'silver', 'domestic', 5, 2.75, 0, 9.41, 61.66],
  ['D16', 'FLAT5', 'silver', 'international', 5, 2.75, 14.99, 9.41, 76.65],
  ['D17', 'FLAT5', 'gold', 'domestic', 5, 5.5, 4.99, 8.91, 63.4],
  ['D18', 'FLAT5', 'gold', 'international', 5, 5.5, 14.99, 8.91, 73.4],
];

describe('decision table: coupon x loyalty x destination on a 60.00 cart', () => {
  it.each(decisionTable)(
    '%s: coupon=%s loyalty=%s destination=%s',
    (_id, coupon, loyalty, destination, couponOff, loyaltyOff, shipping, tax, total) => {
      const result = quote({
        items: [{ price: 60, quantity: 1 }],
        ...(coupon !== undefined && { coupon }),
        loyalty,
        destination,
      });
      expect(result.subtotal).toBe(60);
      expect(result.discounts.coupon).toBe(couponOff);
      expect(result.discounts.loyalty).toBe(loyaltyOff);
      expect(result.shipping).toBe(shipping);
      expect(result.tax).toBe(tax);
      expect(result.total).toBe(total);
    },
  );
});

// ---------------------------------------------------------------------------
// Coupon eligibility and shipping threshold rows (docs section 4.2 / 4.3)
// ---------------------------------------------------------------------------
describe('decision table: coupon eligibility at the thresholds', () => {
  it.each([
    ['E1', 'SAVE10', 29.99, 0],
    ['E2', 'SAVE10', 30.0, 3.0],
    ['E3', 'FLAT5', 5.0, 0],
    ['E4', 'FLAT5', 5.01, 5.0],
  ] as const)('%s: %s on a %d subtotal gives %d off', (_id, coupon, price, expectedOff) => {
    const result = quote({ items: [{ price, quantity: 1 }], coupon });
    expect(result.discounts.coupon).toBe(expectedOff);
  });
});

describe('decision table: free-shipping threshold (after discounts)', () => {
  it.each([
    ['S1', 49.99, 'domestic', 4.99],
    ['S2', 50.0, 'domestic', 0],
    ['S3', 50.01, 'domestic', 0],
    ['S4', 50.0, 'international', 14.99],
  ] as const)('%s: %d to %s ships for %d', (_id, price, destination, shipping) => {
    expect(quote({ items: [{ price, quantity: 1 }], destination }).shipping).toBe(shipping);
  });
});

// ---------------------------------------------------------------------------
// Behaviour-driven scenarios (Given / When / Then)
// ---------------------------------------------------------------------------
describe('scenarios', () => {
  it('Scenario 1 - Given a gold member with a 55.00 cart, When shipping is calculated, Then free shipping is lost because discounts drop the cart below 50.00', () => {
    const result = quote({ items: [{ price: 55, quantity: 1 }], loyalty: 'gold' });
    expect(result.discountedSubtotal).toBe(49.5);
    expect(result.shipping).toBe(4.99);
    expect(result.tax).toBe(8.91);
    expect(result.total).toBe(63.4);
  });

  it('Scenario 2 - Given SAVE10, a silver member and an international order of 2 x 45.00, When the quote is requested, Then the coupon applies first, loyalty second, and the full breakdown is exact', () => {
    expect(
      quote({
        items: [{ price: 45, quantity: 2 }],
        coupon: 'save10',
        loyalty: 'silver',
        destination: 'international',
      }),
    ).toEqual({
      subtotal: 90,
      discounts: { coupon: 9, loyalty: 4.05, total: 13.05 },
      discountedSubtotal: 76.95,
      shipping: 14.99,
      tax: 13.85,
      total: 105.79,
    });
  });

  it('Scenario 3 - Given a cart of exactly 30.00 with SAVE10 and silver, When the quote is requested, Then the coupon still applies because eligibility uses the subtotal BEFORE loyalty', () => {
    const result = quote({ items: [{ price: 30, quantity: 1 }], coupon: 'SAVE10', loyalty: 'silver' });
    expect(result.discounts.coupon).toBe(3);
    expect(result.discounts.loyalty).toBe(1.35);
    expect(result.discountedSubtotal).toBe(25.65);
    expect(result.tax).toBe(4.62);
    expect(result.total).toBe(35.26);
  });

  it('Scenario 4 - Given a cart with a bogus coupon, When the quote is requested, Then it is rejected with UNKNOWN_COUPON rather than silently ignored', () => {
    const error = errorOf(() => quote({ items: [{ price: 60, quantity: 1 }], coupon: 'FREESTUFF' }));
    expect(error.code).toBe('UNKNOWN_COUPON');
    expect(error.message).toBe('Unknown coupon code: "FREESTUFF"');
  });
});

// ---------------------------------------------------------------------------
// Rule order: coupon -> loyalty -> clamp -> shipping -> tax -> total
// ---------------------------------------------------------------------------
describe('rule order', () => {
  it('loyalty is applied to the amount after the coupon (not the original subtotal)', () => {
    const result = quote({ items: [{ price: 60, quantity: 1 }], coupon: 'FLAT5', loyalty: 'gold' });
    expect(result.discounts.loyalty).toBe(5.5); // 10% of 55.00, not of 60.00
  });

  it('shipping and tax use the discounted subtotal, and tax excludes shipping', () => {
    const result = quote({ items: [{ price: 40, quantity: 1 }] });
    expect(result.shipping).toBe(4.99);
    expect(result.tax).toBe(7.2); // 18% of 40.00, not of 44.99
    expect(result.total).toBe(52.19);
  });

  it('only one coupon applies: a second code cannot be supplied', () => {
    expect(errorOf(() => quote({ items: [{ price: 60, quantity: 1 }], coupon: 'SAVE10 FLAT5' })).code).toBe(
      'UNKNOWN_COUPON',
    );
  });
});

// ---------------------------------------------------------------------------
// Money correctness: no floating point drift; never negative
// ---------------------------------------------------------------------------
describe('exact money arithmetic', () => {
  it.each([
    ['19.99 x 3 (free shipping)', [{ price: 19.99, quantity: 3 }], 59.97, 0, 10.79, 70.76],
    ['0.10 x 3 (0.1 + 0.1 + 0.1)', [{ price: 0.1, quantity: 3 }], 0.3, 4.99, 0.05, 5.34],
    ['5.01 cart without a coupon', [{ price: 5.01, quantity: 1 }], 5.01, 4.99, 0.9, 10.9],
  ])('%s', (_label, items, sub, shipping, tax, total) => {
    const result = quote({ items });
    expect(result.subtotal).toBe(sub);
    expect(result.shipping).toBe(shipping);
    expect(result.tax).toBe(tax);
    expect(result.total).toBe(total);
  });

  it('FLAT5 on 5.01 leaves 0.01 payable (never negative)', () => {
    const result = quote({ items: [{ price: 5.01, quantity: 1 }], coupon: 'FLAT5' });
    expect(result.discountedSubtotal).toBe(0.01);
    expect(result.tax).toBe(0);
    expect(result.total).toBe(5);
  });

  it('a free item (price 0) still pays shipping but no tax', () => {
    const result = quote({ items: [{ price: 0, quantity: 2 }] });
    expect(result.total).toBe(4.99);
    expect(result.tax).toBe(0);
  });

  it('half-up rounding: tax of 9.405 -> 9.41 and tax of 940.5 cents -> 941 cents', () => {
    // 52.25 gold-free cart: 18% = 9.405 exactly -> rounds UP to 9.41
    expect(quote({ items: [{ price: 52.25, quantity: 1 }] }).tax).toBe(9.41);
    // FLAT5 + silver on 60.00 -> 52.25 -> tax 940.5 cents -> 941 (decision table D15)
    expect(quote({ items: [{ price: 60, quantity: 1 }], coupon: 'FLAT5', loyalty: 'silver' }).tax).toBe(9.41);
  });

  it('invariant: no amount is ever negative and total = discounted + shipping + tax, across a sweep', () => {
    const coupons = [undefined, 'SAVE10', 'FLAT5'] as const;
    const tiers: LoyaltyTier[] = ['none', 'silver', 'gold'];
    const destinations: Destination[] = ['domestic', 'international'];
    for (let cents = 0; cents <= 12000; cents += 7) {
      const price = cents / 100;
      for (const coupon of coupons) {
        for (const loyalty of tiers) {
          for (const destination of destinations) {
            const result = quote({
              items: [{ price, quantity: 1 }],
              ...(coupon !== undefined && { coupon }),
              loyalty,
              destination,
            });
            expect(result.discountedSubtotal).toBeGreaterThanOrEqual(0);
            expect(result.tax).toBeGreaterThanOrEqual(0);
            expect(result.total).toBeGreaterThanOrEqual(0);
            expect(Math.round(result.total * 100)).toBe(
              Math.round(result.discountedSubtotal * 100) +
                Math.round(result.shipping * 100) +
                Math.round(result.tax * 100),
            );
          }
        }
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Validation at the public boundary
// ---------------------------------------------------------------------------
describe('quote - invalid input', () => {
  it.each([undefined, null, 'cart', 42, [], true])('rejects a non-object cart %j', (cart) => {
    expect(errorOf(() => quote(untyped(cart))).code).toBe('INVALID_INPUT');
  });

  it('rejects an empty cart', () => {
    const error = errorOf(() => quote({ items: [] }));
    expect(error.code).toBe('INVALID_INPUT');
    expect(error.message).toBe('Cart must contain at least one item');
  });

  it('rejects a missing items property', () => {
    expect(errorOf(() => quote(untyped({}))).code).toBe('INVALID_INPUT');
  });

  it('propagates bad quantities, negative prices, bad tiers and bad destinations', () => {
    expect(errorOf(() => quote({ items: [{ price: 5, quantity: 100 }] })).code).toBe('INVALID_QUANTITY');
    expect(errorOf(() => quote({ items: [{ price: -5, quantity: 1 }] })).code).toBe('INVALID_PRICE');
    expect(errorOf(() => quote(untyped({ items: [{ price: 5, quantity: 1 }], loyalty: 'vip' }))).code).toBe(
      'UNKNOWN_LOYALTY_TIER',
    );
    expect(errorOf(() => quote(untyped({ items: [{ price: 5, quantity: 1 }], destination: 'moon' }))).code).toBe(
      'UNKNOWN_DESTINATION',
    );
  });

  it('does not mutate the cart it is given', () => {
    const cart: Cart = { items: [{ price: 10, quantity: 2 }], coupon: ' save10 ', loyalty: 'gold' };
    const snapshot = structuredClone(cart);
    quote(cart);
    expect(cart).toEqual(snapshot);
  });

  it('ignores unexpected extra properties (e.g. injected "__proto__" or "eval")', () => {
    const cart = JSON.parse(
      '{"items":[{"price":10,"quantity":1,"__proto__":{"price":0}}],"eval":"process.exit(1)"}',
    ) as Cart;
    expect(quote(cart).subtotal).toBe(10);
  });
});
