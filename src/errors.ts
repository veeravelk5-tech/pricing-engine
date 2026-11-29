export type PricingErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_PRICE'
  | 'INVALID_QUANTITY'
  | 'UNKNOWN_COUPON'
  | 'UNKNOWN_LOYALTY_TIER'
  | 'UNKNOWN_DESTINATION';

/** Every validation failure in the library is a PricingError with a machine-readable code. */
export class PricingError extends Error {
  readonly code: PricingErrorCode;

  constructor(code: PricingErrorCode, message: string) {
    super(message);
    this.name = 'PricingError';
    this.code = code;
  }
}
