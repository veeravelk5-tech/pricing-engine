import { describe, expect, it } from 'vitest';
import {
  clampCents,
  fromCents,
  percentOf,
  roundHalfUpDiv,
  toCents,
} from '../src/money';

describe('toCents / fromCents', () => {
  it.each([
    [0, 0],
    [0.1, 10],
    [19.99, 1999], // 19.99 * 100 === 1998.9999999999998 in floating point
    [1.01, 101],
    [1234.56, 123456],
  ])('toCents(%d) === %d', (amount, cents) => {
    expect(toCents(amount)).toBe(cents);
  });

  it('fromCents converts back to a currency amount', () => {
    expect(fromCents(1999)).toBe(19.99);
    expect(fromCents(0)).toBe(0);
  });
});

describe('roundHalfUpDiv', () => {
  it.each([
    [449, 100, 4],
    [450, 100, 5], // exactly half rounds UP
    [451, 100, 5],
    [0, 100, 0],
    [100, 100, 1],
    [1, 2, 1],
  ])('roundHalfUpDiv(%d, %d) === %d', (n, d, expected) => {
    expect(roundHalfUpDiv(n, d)).toBe(expected);
  });

  it.each([
    [-1, 100],
    [1, 0],
    [1, -5],
    [1.5, 100],
    [Number.NaN, 100],
  ])('rejects invalid arguments (%d, %d)', (n, d) => {
    expect(() => roundHalfUpDiv(n, d)).toThrow(RangeError);
  });
});

describe('percentOf', () => {
  it('computes whole-percent shares of cents, half-up', () => {
    expect(percentOf(6000, 10)).toBe(600);
    expect(percentOf(5225, 18)).toBe(941); // 940.5 -> 941
    expect(percentOf(5130, 18)).toBe(923); // 923.4 -> 923
  });
});

describe('clampCents', () => {
  it('never returns a negative amount', () => {
    expect(clampCents(-1)).toBe(0);
    expect(clampCents(-500)).toBe(0);
  });
  it('leaves zero and positive amounts untouched', () => {
    expect(clampCents(0)).toBe(0);
    expect(clampCents(1)).toBe(1);
  });
});
