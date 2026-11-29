import { PricingError } from './errors';
import { fromCents, toCents } from './money';
import type { Cents, CartItem } from './types';

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 99;
/** Upper bound keeps every intermediate cent value a safe integer. */
export const MAX_UNIT_PRICE = 1_000_000;

function show(value: unknown): string {
  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

function isValidPrice(price: unknown): price is number {
  if (typeof price !== 'number' || !Number.isFinite(price)) return false;
  if (price < 0 || price > MAX_UNIT_PRICE) return false;
  // At most 2 decimals: the cent value must be a whole number (tolerating float noise).
  const cents = price * 100;
  return Math.abs(cents - Math.round(cents)) < 1e-6;
}

function isValidQuantity(quantity: unknown): quantity is number {
  return (
    typeof quantity === 'number' &&
    Number.isInteger(quantity) &&
    quantity >= MIN_QUANTITY &&
    quantity <= MAX_QUANTITY
  );
}

function lineCents(item: unknown, index: number): Cents {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    throw new PricingError('INVALID_INPUT', `Item ${index}: must be an object with price and quantity`);
  }
  const { price, quantity } = item as Record<string, unknown>;
  if (!isValidPrice(price)) {
    throw new PricingError(
      'INVALID_PRICE',
      `Item ${index}: price must be a number from 0 to ${MAX_UNIT_PRICE} with at most 2 decimals (got ${show(price)})`,
    );
  }
  if (!isValidQuantity(quantity)) {
    throw new PricingError(
      'INVALID_QUANTITY',
      `Item ${index}: quantity must be an integer from ${MIN_QUANTITY} to ${MAX_QUANTITY} (got ${show(quantity)})`,
    );
  }
  return toCents(price) * quantity;
}

/** Validated subtotal in integer cents. Public boundary: `items` is not trusted. */
export function subtotalCents(items: unknown): Cents {
  if (!Array.isArray(items)) {
    throw new PricingError('INVALID_INPUT', 'items must be an array');
  }
  return items.reduce<Cents>((sum, item, index) => sum + lineCents(item, index), 0);
}

/** Sum of unit price x quantity for every line, in currency units. */
export function subtotal(items: readonly CartItem[]): number {
  return fromCents(subtotalCents(items));
}
