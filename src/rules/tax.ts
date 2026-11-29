import { percentOf } from '../money';
import type { Cents } from '../types';

/** Whole percent. Kept as an integer so tax is computed with integer maths only. */
export const TAX_PERCENT = 18;

/** Tax in cents on the discounted subtotal, rounded half-up. */
export function taxAmount(discountedSubtotalCents: Cents): Cents {
  return percentOf(discountedSubtotalCents, TAX_PERCENT);
}
