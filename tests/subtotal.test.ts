import { describe, expect, it } from 'vitest';
import { PricingError } from '../src/errors';
import { MAX_UNIT_PRICE, subtotal, subtotalCents } from '../src/subtotal';
import type { CartItem } from '../src/types';

/** Lets tests feed deliberately wrong shapes through the typed public API. */
const untyped = (value: unknown): CartItem[] => value as CartItem[];

function errorOf(fn: () => unknown): PricingError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(PricingError);
    return error as PricingError;
  }
  throw new Error('expected the function to throw');
}

describe('subtotal - happy path', () => {
  it('multiplies unit price by quantity and sums the lines', () => {
    expect(
      subtotal([
        { price: 10, quantity: 2 },
        { price: 5.5, quantity: 1 },
      ]),
    ).toBe(25.5);
  });

  it('has no floating point drift (0.1 x 3 is 0.3, not 0.30000000000000004)', () => {
    expect(subtotal([{ price: 0.1, quantity: 3 }])).toBe(0.3);
  });

  it('handles prices like 19.99 exactly', () => {
    expect(subtotal([{ price: 19.99, quantity: 3 }])).toBe(59.97);
  });

  it('returns 0 for an empty item list (quote() rejects empty carts separately)', () => {
    expect(subtotal([])).toBe(0);
  });

  it('accepts a free item (price 0)', () => {
    expect(subtotal([{ price: 0, quantity: 5 }])).toBe(0);
  });

  it('subtotalCents returns integer cents', () => {
    expect(subtotalCents([{ price: 19.99, quantity: 3 }])).toBe(5997);
  });
});

describe('subtotal - quantity boundaries (0, 1, 99, 100)', () => {
  it.each([
    [0, false],
    [1, true],
    [2, true],
    [98, true],
    [99, true],
    [100, false],
  ])('quantity %d accepted: %s', (quantity, accepted) => {
    const run = () => subtotal([{ price: 1, quantity }]);
    if (accepted) {
      expect(run()).toBe(quantity);
    } else {
      expect(errorOf(run).code).toBe('INVALID_QUANTITY');
    }
  });

  it.each([-1, 1.5, 0.99, Number.NaN, Infinity, '2', null, undefined, true, {}])(
    'rejects non-integer or non-number quantity %j',
    (quantity) => {
      expect(errorOf(() => subtotal(untyped([{ price: 1, quantity }]))).code).toBe(
        'INVALID_QUANTITY',
      );
    },
  );

  it('gives a clear message naming the item and the allowed range', () => {
    const error = errorOf(() => subtotal([{ price: 1, quantity: 100 }]));
    expect(error.message).toBe('Item 0: quantity must be an integer from 1 to 99 (got 100)');
  });
});

describe('subtotal - price validation', () => {
  it.each([-0.01, -5, Number.NaN, Infinity, -Infinity, '10', null, undefined, {}, [], 12.345])(
    'rejects invalid price %j',
    (price) => {
      expect(errorOf(() => subtotal(untyped([{ price, quantity: 1 }]))).code).toBe(
        'INVALID_PRICE',
      );
    },
  );

  it('accepts the maximum unit price and rejects anything above it', () => {
    expect(subtotal([{ price: MAX_UNIT_PRICE, quantity: 1 }])).toBe(MAX_UNIT_PRICE);
    expect(errorOf(() => subtotal([{ price: MAX_UNIT_PRICE + 0.01, quantity: 1 }])).code).toBe(
      'INVALID_PRICE',
    );
  });

  it('gives a clear message for a negative price', () => {
    const error = errorOf(() => subtotal([{ price: -1, quantity: 1 }]));
    expect(error.message).toBe(
      `Item 0: price must be a number from 0 to ${MAX_UNIT_PRICE} with at most 2 decimals (got -1)`,
    );
  });
});

describe('subtotal - malformed containers', () => {
  it.each([undefined, null, 'items', 42, {}])('rejects non-array items %j', (items) => {
    expect(errorOf(() => subtotal(untyped(items))).code).toBe('INVALID_INPUT');
  });

  it.each([null, undefined, 7, 'item', []])('rejects a non-object item %j', (item) => {
    expect(errorOf(() => subtotal(untyped([item]))).code).toBe('INVALID_INPUT');
  });

  it('reports the index of the bad item', () => {
    const error = errorOf(() =>
      subtotal([
        { price: 1, quantity: 1 },
        { price: 1, quantity: 0 },
      ]),
    );
    expect(error.message).toContain('Item 1');
  });
});
