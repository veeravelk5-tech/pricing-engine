import { describe, expect, it } from 'vitest';
import { taxAmount } from '../src/rules/tax';

describe('tax - 18% on the discounted subtotal, rounded half-up to 2 decimals', () => {
  it.each([
    ['zero', 0, 0],
    ['100.00 -> 18.00', 10000, 1800],
    ['49.99 -> 8.9982 -> 9.00', 4999, 900],
    ['50.00 -> 9.00', 5000, 900],
    ['51.30 -> 9.234 -> 9.23', 5130, 923],
  ])('%s', (_label, discounted, expected) => {
    expect(taxAmount(discounted)).toBe(expected);
  });
});

describe('tax - regression for DEF-001 (exact half-cent must round UP)', () => {
  it.each([
    ['52.25 -> 9.405 -> 9.41', 5225, 941],
    ['1.25 -> 0.225 -> 0.23', 125, 23],
    ['0.25 -> 0.045 -> 0.05', 25, 5],
    ['0.01 -> 0.0018 -> 0.00', 1, 0],
    ['0.03 -> 0.0054 -> 0.01', 3, 1],
  ])('%s', (_label, discounted, expected) => {
    expect(taxAmount(discounted)).toBe(expected);
  });

  it('is exact for every cent value up to 1000.00 (compared with pure integer maths)', () => {
    for (let cents = 0; cents <= 100_000; cents++) {
      const exact = Math.floor((cents * 18 * 2 + 100) / 200); // half-up of cents*18/100
      expect(taxAmount(cents)).toBe(exact);
    }
  });
});
