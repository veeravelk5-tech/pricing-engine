import { describe, expect, it } from 'vitest';
import * as api from '../src/index';

describe('public API', () => {
  it('exports quote, subtotal, PricingError and the quantity limits', () => {
    expect(typeof api.quote).toBe('function');
    expect(typeof api.subtotal).toBe('function');
    expect(api.PricingError).toBeDefined();
    expect(api.MIN_QUANTITY).toBe(1);
    expect(api.MAX_QUANTITY).toBe(99);
  });

  it('works end to end through the package entry point', () => {
    expect(api.quote({ items: [{ price: 10, quantity: 2 }] }).total).toBe(28.59);
  });

  it('PricingError carries a code and name', () => {
    const error = new api.PricingError('INVALID_INPUT', 'boom');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('PricingError');
    expect(error.code).toBe('INVALID_INPUT');
    expect(error.message).toBe('boom');
  });
});
