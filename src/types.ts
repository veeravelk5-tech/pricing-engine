/** Integer number of cents. All internal arithmetic uses this to avoid float drift. */
export type Cents = number;

export interface CartItem {
  /** Unit price in currency units, e.g. 19.99. Must be >= 0 with at most 2 decimals. */
  price: number;
  /** Whole number from 1 to 99. */
  quantity: number;
}

export type LoyaltyTier = 'none' | 'silver' | 'gold';
export type Destination = 'domestic' | 'international';
export type CouponCode = 'SAVE10' | 'FLAT5';

export interface Cart {
  items: CartItem[];
  /** Optional coupon code; compared case-insensitively after trimming. */
  coupon?: string;
  /** Defaults to 'none'. */
  loyalty?: LoyaltyTier;
  /** Defaults to 'domestic'. */
  destination?: Destination;
}

export interface Quote {
  subtotal: number;
  discounts: { coupon: number; loyalty: number; total: number };
  discountedSubtotal: number;
  shipping: number;
  tax: number;
  total: number;
}
