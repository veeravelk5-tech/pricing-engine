import { PricingError } from '../errors';
import type { Cents } from '../types';

export const FREE_SHIPPING_THRESHOLD: Cents = 5000; // 50.00, inclusive
export const DOMESTIC_SHIPPING: Cents = 499;
export const INTERNATIONAL_SHIPPING: Cents = 1499;

/**
 * Shipping in cents, based on the subtotal AFTER all discounts.
 * International orders always pay the flat international rate.
 */
export function shippingCost(discountedSubtotalCents: Cents, destination: unknown = 'domestic'): Cents {
  switch (destination) {
    case 'domestic':
      return discountedSubtotalCents >= FREE_SHIPPING_THRESHOLD ? 0 : DOMESTIC_SHIPPING;
    case 'international':
      return INTERNATIONAL_SHIPPING;
    default:
      throw new PricingError(
        'UNKNOWN_DESTINATION',
        `Unknown destination: ${JSON.stringify(String(destination).slice(0, 32))} (expected domestic or international)`,
      );
  }
}
