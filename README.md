# Pricing and Discount Engine

A small, dependency-free TypeScript library that prices an online-store cart: subtotal, coupon and loyalty
discounts, shipping and tax - built **test-first** with Vitest. All money is calculated in **integer cents**,
so there is no floating-point drift.

![CI](https://img.shields.io/badge/tests-204%20passing-brightgreen) ![coverage](https://img.shields.io/badge/branch%20coverage-100%25-brightgreen)

## Setup

Requires **Node.js 22 LTS** (`.nvmrc` is included).

```bash
git clone <your-repo-url> pricing-engine
cd pricing-engine
npm ci
npm test
```

## Commands

| Command | What it does |
|---|---|
| `npm test` | Run all tests once (Vitest) |
| `npm run test:watch` | Watch mode, handy for the red-green-refactor loop |
| `npm run coverage` | Run tests with v8 coverage; **fails if any threshold < 90%** (set in `vitest.config.ts`). HTML report in `coverage/index.html` |
| `npm run typecheck` | `tsc --noEmit` (strict mode) |
| `npm run lint` | ESLint with the TypeScript plugin |
| `npm run check` | typecheck + lint + coverage |

A saved copy of the coverage report is in [`docs/coverage-report/`](docs/coverage-report/index.html).

## Usage

```ts
import { quote, subtotal, PricingError } from './src/index';

subtotal([{ price: 19.99, quantity: 3 }]); // 59.97

quote({
  items: [{ price: 45, quantity: 2 }],
  coupon: ' save10 ',       // optional, case-insensitive, trimmed
  loyalty: 'silver',        // 'none' (default) | 'silver' | 'gold'
  destination: 'international', // 'domestic' (default) | 'international'
});
// {
//   subtotal: 90,
//   discounts: { coupon: 9, loyalty: 4.05, total: 13.05 },
//   discountedSubtotal: 76.95,
//   shipping: 14.99,
//   tax: 13.85,
//   total: 105.79
// }

try {
  quote({ items: [{ price: 10, quantity: 100 }] });
} catch (e) {
  if (e instanceof PricingError) console.log(e.code, e.message);
  // INVALID_QUANTITY  Item 0: quantity must be an integer from 1 to 99 (got 100)
}
```

## Business rules and rule order

`quote()` applies the rules in this fixed order (also documented in `src/quote.ts`):

1. **Validate** the cart and compute the **subtotal** (price x quantity, quantity must be an integer 1-99)
2. **Coupon** (only one per order). `SAVE10` = 10% off if subtotal >= 30.00; `FLAT5` = 5.00 off if subtotal > 5.00. Eligibility uses the subtotal *before* any discount.
3. **Loyalty** on the amount *after* the coupon: silver 5%, gold 10%
4. **Clamp**: the discounted subtotal is never negative
5. **Shipping** on the discounted subtotal: domestic is free at 50.00 or more, otherwise 4.99; international is always 14.99
6. **Tax**: 18% of the discounted subtotal (shipping is not taxed), rounded half-up to 2 decimals
7. **Total** = discounted subtotal + shipping + tax

Percentage discounts are also rounded half-up to whole cents.

## Errors

Every validation failure throws a `PricingError` with a `code` and a clear message.

| Code | Cause |
|---|---|
| `INVALID_INPUT` | Cart or items malformed, empty cart, coupon not a string |
| `INVALID_PRICE` | Not a number, negative, more than 2 decimals, or above 1,000,000 |
| `INVALID_QUANTITY` | Not an integer from 1 to 99 |
| `UNKNOWN_COUPON` | Coupon is not `SAVE10` or `FLAT5` (unknown codes are rejected, never ignored) |
| `UNKNOWN_LOYALTY_TIER` | Tier is not `none`, `silver` or `gold` |
| `UNKNOWN_DESTINATION` | Destination is not `domestic` or `international` |

## Project layout

```
src/
  money.ts          integer-cent helpers: toCents, roundHalfUpDiv, percentOf, clampCents
  subtotal.ts       input validation + subtotal
  errors.ts         PricingError and error codes
  types.ts          Cart, Quote, ...
  rules/            coupon.ts, loyalty.ts, shipping.ts, tax.ts - pure functions, one per rule
  quote.ts          composes the rules in a fixed order
  index.ts          public API
tests/              one test file per module + quote.test.ts (end-to-end) + index.test.ts
docs/
  test-design.md    partitions, boundaries, decision tables, scenarios, traceability
  defects/          DEF-001 defect report
  coverage-report/  saved HTML coverage report
```

## Testing approach

- **Test-first:** every rule has a `test(red)` commit (failing) followed by a `feat(green)` commit. Run `git log --oneline --reverse` to see the cycle, including one defect found and fixed (DEF-001).
- **Techniques:** equivalence partitions, boundary values (quantity 0/1/99/100; coupon thresholds; free-shipping threshold), an 18-column decision table, Given/When/Then scenarios, and an invariant sweep. All documented in [`docs/test-design.md`](docs/test-design.md).
- **Table-driven:** `it.each` is used for boundaries and the decision table.
- **Coverage:** branches, lines, functions and statements must all be >= 90% (currently 100%).

## Security

- All input is validated at the public boundary (`quote`, `subtotal`); numbers are never assumed to be numbers.
- Coupon codes are trimmed and compared case-insensitively; unknown codes are rejected.
- Rules are a fixed lookup/`switch`; there is no `eval`, no `Function`, and no dynamic rule loading (ESLint enforces `no-eval`, `no-implied-eval`, `no-new-func`).
- Tier lookup uses `Object.hasOwn`, so keys like `constructor` or `__proto__` are rejected.
- Discounted amounts are clamped so a price can never go negative.
