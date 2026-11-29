# Defect Report DEF-001

| Field | Value |
|---|---|
| **ID** | DEF-001 |
| **Title** | Tax is rounded down instead of half-up when 18% of the discounted subtotal lands exactly on a half-cent |
| **Module** | `src/rules/tax.ts` (found through `quote()`) |
| **Severity** | Major - customers are under-charged by 1 cent; violates the "rounded half-up" requirement |
| **Priority** | High - tax must be exact and auditable |
| **Found by** | Decision-table test row D15 (`tests/quote.test.ts`), while implementing `quote()` |
| **Found in** | commit "feat: compose rules in quote(); 3 decision-table tests failing (DEF-001 ...)" |
| **Fixed in** | commit "fix(green): DEF-001 compute tax with integer half-up division ..." |
| **Status** | Fixed and verified |

## Description
The first version of `taxAmount` multiplied the amount in currency units by the floating-point constant `0.18`:

```ts
Math.round(fromCents(discountedCents) * 0.18 * 100)
```

For a discounted subtotal of 52.25, 18% is exactly 9.405, which must round half-up to **9.41**. Because
`0.18` and `52.25 * 0.18` cannot be represented exactly in binary floating point, the product came out slightly
below the true value and `Math.round` rounded down to **9.40**. The unit tests written beforehand (100.00, 49.99,
50.00, 51.30) did not hit an exact half-cent, so they passed.

## Steps to reproduce
1. `quote({ items: [{ price: 60, quantity: 1 }], coupon: 'FLAT5', loyalty: 'silver' })`
2. Discounted subtotal = 60.00 - 5.00 - 2.75 = 52.25.
3. Inspect `result.tax`.

Smaller reproduction: `taxAmount` of 125 cents (1.25): `1.25 * 0.18 * 100 = 22.499999999999996`.

## Expected vs actual
| | Tax |
|---|---|
| Expected | 9.41 (941 cents) |
| Actual | 9.40 (940 cents) |

## Root cause
Floating-point multiplication before rounding. The requirement to avoid floating-point drift (see
`docs/test-design.md`, section 7) was not applied to the tax rule.

## Fix
Tax is computed purely with integers: `percentOf(cents, 18)` = `roundHalfUpDiv(cents * 18, 100)`, where
half-up is decided with integer remainders (`remainder * 2 >= denominator`). `TAX_RATE = 0.18` was replaced by
`TAX_PERCENT = 18`.

## Verification
- Regression tests added *before* the fix (they failed, commit `test(red): DEF-001 ...`): 52.25, 1.25, 0.25, 0.01, 0.03.
- Exhaustive test: every amount from 0 to 1000.00 in cents is compared with pure integer arithmetic.
- Decision-table rows D15 and D16 now pass.

## Lesson
Rounding rules need a test input that lands *exactly* on the rounding boundary; ordinary "typical" values hide
this class of bug. Money must stay in integer cents until the very last step.
