import { PricingError } from './errors';
import { clampCents, fromCents } from './money';
import { couponDiscount } from './rules/coupon';
import { loyaltyDiscount } from './rules/loyalty';
import { shippingCost } from './rules/shipping';
import { taxAmount } from './rules/tax';
import { subtotalCents } from './subtotal';
import type { Cart, Quote } from './types';

/**
 * Price a cart. Rules are applied in this fixed order:
 *
 *   1. validate input and compute the subtotal
 *   2. coupon       - eligibility is judged on the subtotal
 *   3. loyalty      - percentage of the amount AFTER the coupon
 *   4. clamp        - discounted subtotal can never be negative
 *   5. shipping     - based on the discounted subtotal (international is flat)
 *   6. tax          - 18% of the discounted subtotal (shipping is not taxed)
 *   7. total        - discounted subtotal + shipping + tax
 *
 * Everything is calculated in integer cents and converted to currency units only at the end.
 * Throws PricingError for any invalid input.
 */
export function quote(cart: Cart): Quote {
  if (typeof cart !== 'object' || cart === null || Array.isArray(cart)) {
    throw new PricingError('INVALID_INPUT', 'cart must be an object');
  }
  const { items, coupon, loyalty, destination } = cart;

  const subtotal = subtotalCents(items);
  if (items.length === 0) {
    throw new PricingError('INVALID_INPUT', 'Cart must contain at least one item');
  }

  const couponOff = couponDiscount(subtotal, coupon);
  const afterCoupon = subtotal - couponOff;
  const loyaltyOff = loyaltyDiscount(afterCoupon, loyalty);
  const discounted = clampCents(afterCoupon - loyaltyOff);

  const shipping = shippingCost(discounted, destination);
  const tax = taxAmount(discounted);
  const total = discounted + shipping + tax;

  return {
    subtotal: fromCents(subtotal),
    discounts: {
      coupon: fromCents(couponOff),
      loyalty: fromCents(loyaltyOff),
      total: fromCents(couponOff + loyaltyOff),
    },
    discountedSubtotal: fromCents(discounted),
    shipping: fromCents(shipping),
    tax: fromCents(tax),
    total: fromCents(total),
  };
}
