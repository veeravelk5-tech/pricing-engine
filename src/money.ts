import type { Cents } from './types';

const CENTS_PER_UNIT = 100;

/** Convert a currency amount (e.g. 19.99) to integer cents. */
export function toCents(amount: number): Cents {
  return Math.round(amount * CENTS_PER_UNIT);
}

/** Convert integer cents to a currency amount. Division by 100 gives the nearest double. */
export function fromCents(cents: Cents): number {
  return cents / CENTS_PER_UNIT;
}

/**
 * Integer division rounded half-up: 4.5 -> 5, 4.49 -> 4.
 * Works only with integers so no floating-point error can creep in.
 */
export function roundHalfUpDiv(numerator: number, denominator: number): number {
  if (
    !Number.isSafeInteger(numerator) ||
    !Number.isSafeInteger(denominator) ||
    numerator < 0 ||
    denominator <= 0
  ) {
    throw new RangeError(
      `roundHalfUpDiv needs a non-negative integer numerator and a positive integer denominator (got ${numerator}, ${denominator})`,
    );
  }
  const remainder = numerator % denominator;
  const quotient = (numerator - remainder) / denominator;
  return remainder * 2 >= denominator ? quotient + 1 : quotient;
}

/** `percent`% of `cents`, rounded half-up to whole cents. `percent` must be an integer. */
export function percentOf(cents: Cents, percent: number): Cents {
  return roundHalfUpDiv(cents * percent, 100);
}

/** Prices are never negative after discounts. */
export function clampCents(cents: Cents): Cents {
  return cents < 0 ? 0 : cents;
}
