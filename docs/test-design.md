# Test Design - Pricing and Discount Engine

All money values below are in currency units (e.g. `60.00`). Internally the library works in integer cents.
Every row in every table below is executed by a named test; the "Test" column says where.

## 1. Scope and test approach

| Level | What | Where |
|---|---|---|
| Unit | Each pure rule in isolation (`money`, `subtotal`, `coupon`, `loyalty`, `shipping`, `tax`) | `tests/<module>.test.ts` |
| Integration / end-to-end | `quote()` composing all rules in the documented order | `tests/quote.test.ts` |
| Public API | Entry point exports | `tests/index.test.ts` |

Techniques used: equivalence partitioning (section 2), boundary value analysis (section 3), decision tables (section 4),
invariant / property-style sweep (section 5), negative and security tests (section 6).
Every rule was written test-first; `git log --oneline` shows each `test(red)` commit followed by its `feat(green)` commit.

**Rule order** (documented in `src/quote.ts`): validate and subtotal -> coupon -> loyalty (on the post-coupon amount) -> clamp at 0 -> shipping (on the discounted subtotal) -> tax (on the discounted subtotal, shipping excluded) -> total.

## 2. Equivalence partitions

| Input | Valid partitions | Invalid partitions | Test file |
|---|---|---|---|
| Quantity | V1: integer 1-99 | I1: below 1 (0, -1); I2: above 99 (100); I3: non-integer (1.5, 0.99); I4: non-number (`"2"`, `null`, `undefined`, `true`, `{}`, `NaN`, `Infinity`) | `subtotal.test.ts` |
| Unit price | V1: 0 to 1,000,000 with at most 2 decimals | I1: negative; I2: more than 2 decimals (12.345); I3: above 1,000,000; I4: non-number / `NaN` / `Infinity` | `subtotal.test.ts` |
| Items container | V1: non-empty array of objects | I1: not an array; I2: item not an object; I3: empty array (rejected by `quote`, subtotal 0 in `subtotal`) | `subtotal.test.ts`, `quote.test.ts` |
| Coupon code | V1: none; V2: `SAVE10` in any case/whitespace; V3: `FLAT5` in any case/whitespace | I1: unknown string (`SAVE20`, `""`, `"SAVE 10"`, `"SAVE10 FLAT5"`, `"__proto__"`); I2: non-string | `coupon.test.ts` |
| Coupon eligibility (SAVE10) | V1: subtotal >= 30.00 | N1 (valid but no discount): subtotal < 30.00 | `coupon.test.ts` |
| Coupon eligibility (FLAT5) | V1: subtotal > 5.00 | N1: subtotal <= 5.00 | `coupon.test.ts` |
| Loyalty tier | V1: `none`/omitted; V2: `silver`; V3: `gold` | I1: any other string (`platinum`, `GOLD`, `constructor`); I2: non-string | `loyalty.test.ts` |
| Destination | V1: `domestic`/omitted; V2: `international` | I1: any other string (`Domestic`, `mars`); I2: non-string | `shipping.test.ts` |
| Discounted subtotal (shipping) | V1: < 50.00 (domestic pays 4.99); V2: >= 50.00 (domestic free); V3: any (international pays 14.99) | - | `shipping.test.ts` |

## 3. Boundary value analysis

### 3.1 Quantity (`subtotal.test.ts` - "quantity boundaries (0, 1, 99, 100)")

| Value | Expected |
|---|---|
| 0 | rejected, `INVALID_QUANTITY` |
| 1 | accepted (lowest valid) |
| 2 | accepted |
| 98 | accepted |
| 99 | accepted (highest valid) |
| 100 | rejected, `INVALID_QUANTITY` |

### 3.2 Unit price (`subtotal.test.ts`)

| Value | Expected |
|---|---|
| -0.01 | rejected, `INVALID_PRICE` |
| 0 | accepted (free item) |
| 1,000,000 | accepted (maximum) |
| 1,000,000.01 | rejected, `INVALID_PRICE` |

### 3.3 Coupon thresholds (`coupon.test.ts`, and rows E1-E4 in `quote.test.ts`)

| Coupon | Subtotal | Discount | Why |
|---|---|---|---|
| SAVE10 | 29.99 | 0.00 | below 30.00 |
| SAVE10 | 30.00 | 3.00 | threshold is inclusive ("30 or more") |
| SAVE10 | 30.01 | 3.00 | 3.001 rounds to 3.00 |
| FLAT5 | 4.99 | 0.00 | below 5.00 |
| FLAT5 | 5.00 | 0.00 | threshold is exclusive ("above 5") |
| FLAT5 | 5.01 | 5.00 | leaves 0.01 payable, never negative |

### 3.4 Free-shipping threshold, after discounts (`shipping.test.ts`, rows S1-S4 in `quote.test.ts`)

| Discounted subtotal | Destination | Shipping |
|---|---|---|
| 49.99 | domestic | 4.99 |
| 50.00 | domestic | 0.00 (inclusive) |
| 50.01 | domestic | 0.00 |
| 50.00 | international | 14.99 (no free shipping) |

### 3.5 Rounding boundaries (`money.test.ts`, `tax.test.ts`)

| Exact value | Rounded (half-up) |
|---|---|
| 4.49 cents | 4 |
| 4.50 cents | 5 |
| 940.5 cents (tax on 52.25) | 941 -> 9.41 (this was defect DEF-001) |
| 0.18 cents (tax on 0.01) | 0 |
| 0.54 cents (tax on 0.03) | 1 |

## 4. Decision tables

### 4.1 Coupon x loyalty x destination (cart: one item at 60.00)

Layout note: the table is transposed (one **rule/column per row**) so 18 combinations stay readable.
Test: `tests/quote.test.ts` > "decision table: coupon x loyalty x destination on a 60.00 cart" > row id.

| Rule (test id) | Coupon | Loyalty | Destination | Coupon off | Loyalty off | Discounted | Shipping | Tax | Total |
|---|---|---|---|---|---|---|---|---|---|
| D01 | none | none | domestic | 0.00 | 0.00 | 60.00 | 0.00 | 10.80 | 70.80 |
| D02 | none | none | international | 0.00 | 0.00 | 60.00 | 14.99 | 10.80 | 85.79 |
| D03 | none | silver | domestic | 0.00 | 3.00 | 57.00 | 0.00 | 10.26 | 67.26 |
| D04 | none | silver | international | 0.00 | 3.00 | 57.00 | 14.99 | 10.26 | 82.25 |
| D05 | none | gold | domestic | 0.00 | 6.00 | 54.00 | 0.00 | 9.72 | 63.72 |
| D06 | none | gold | international | 0.00 | 6.00 | 54.00 | 14.99 | 9.72 | 78.71 |
| D07 | SAVE10 | none | domestic | 6.00 | 0.00 | 54.00 | 0.00 | 9.72 | 63.72 |
| D08 | SAVE10 | none | international | 6.00 | 0.00 | 54.00 | 14.99 | 9.72 | 78.71 |
| D09 | SAVE10 | silver | domestic | 6.00 | 2.70 | 51.30 | 0.00 | 9.23 | 60.53 |
| D10 | SAVE10 | silver | international | 6.00 | 2.70 | 51.30 | 14.99 | 9.23 | 75.52 |
| D11 | SAVE10 | gold | domestic | 6.00 | 5.40 | 48.60 | **4.99** | 8.75 | 62.34 |
| D12 | SAVE10 | gold | international | 6.00 | 5.40 | 48.60 | 14.99 | 8.75 | 72.34 |
| D13 | FLAT5 | none | domestic | 5.00 | 0.00 | 55.00 | 0.00 | 9.90 | 64.90 |
| D14 | FLAT5 | none | international | 5.00 | 0.00 | 55.00 | 14.99 | 9.90 | 79.89 |
| D15 | FLAT5 | silver | domestic | 5.00 | 2.75 | 52.25 | 0.00 | **9.41** | 61.66 |
| D16 | FLAT5 | silver | international | 5.00 | 2.75 | 52.25 | 14.99 | **9.41** | 76.65 |
| D17 | FLAT5 | gold | domestic | 5.00 | 5.50 | 49.50 | **4.99** | 8.91 | 63.40 |
| D18 | FLAT5 | gold | international | 5.00 | 5.50 | 49.50 | 14.99 | 8.91 | 73.40 |

Things this table deliberately exposes:
- **D11 and D17**: discounts push a domestic order below 50.00, so free shipping is lost (shipping is judged *after* discounts).
- **D15 and D16**: 18% of 52.25 is exactly 9.405, which must round **up** to 9.41 (half-up).
- **D07 vs D05**: SAVE10 and gold give the same result on a 60.00 cart, so the discounts are independent of each other except through ordering.
- Loyalty always applies to the **post-coupon** amount (e.g. D17: 10% of 55.00 = 5.50, not 10% of 60.00).

### 4.2 Coupon eligibility (`tests/quote.test.ts` > "decision table: coupon eligibility at the thresholds")

| Rule | Coupon | Subtotal | Eligible? | Discount |
|---|---|---|---|---|
| E1 | SAVE10 | 29.99 | no (below 30.00) | 0.00 |
| E2 | SAVE10 | 30.00 | yes | 3.00 |
| E3 | FLAT5 | 5.00 | no (not above 5.00) | 0.00 |
| E4 | FLAT5 | 5.01 | yes | 5.00 |

### 4.3 Shipping (`tests/quote.test.ts` > "decision table: free-shipping threshold (after discounts)")

| Rule | Discounted subtotal | Destination | Shipping |
|---|---|---|---|
| S1 | 49.99 | domestic | 4.99 |
| S2 | 50.00 | domestic | 0.00 |
| S3 | 50.01 | domestic | 0.00 |
| S4 | 50.00 | international | 14.99 |

## 5. Behaviour-driven scenarios (Given / When / Then)

Written as test names in `tests/quote.test.ts` > "scenarios".

| # | Scenario |
|---|---|
| 1 | Given a gold member with a 55.00 cart, When shipping is calculated, Then free shipping is lost (discounted 49.50, shipping 4.99, tax 8.91, total 63.40) |
| 2 | Given SAVE10, a silver member and an international order of 2 x 45.00, When the quote is requested, Then the coupon applies first, loyalty second: 90.00 - 9.00 - 4.05 = 76.95, shipping 14.99, tax 13.85, total 105.79 |
| 3 | Given exactly 30.00 with SAVE10 and silver, When quoted, Then the coupon still applies because eligibility uses the subtotal *before* loyalty (3.00 + 1.35 off -> 25.65, tax 4.62, total 35.26) |
| 4 | Given a bogus coupon, When quoted, Then it is rejected with `UNKNOWN_COUPON` rather than ignored |

## 6. Invariants and rule-order tests (`tests/quote.test.ts`)

- Sweep over 1,715 subtotals (0.00 - 120.00 in 0.07 steps) x 3 coupons x 3 tiers x 2 destinations: discounted subtotal, tax and total are never negative, and `total = discounted + shipping + tax` exactly (compared in integer cents).
- Loyalty is applied to the post-coupon amount; tax excludes shipping; the cart is never mutated.
- `clampCents` is tested directly in `money.test.ts` (negative -> 0, 0 and positive unchanged). `FLAT5` on 5.01 leaves 0.01, the closest the current rules get to the clamp.

## 7. Exact-arithmetic examples (no floating-point drift)

| Cart | Subtotal | Shipping | Tax | Total |
|---|---|---|---|---|
| 19.99 x 3, domestic | 59.97 | 0.00 | 10.79 | 70.76 |
| 0.10 x 3 (naive float gives 0.30000000000000004) | 0.30 | 4.99 | 0.05 | 5.34 |
| 5.01 x 1, no coupon | 5.01 | 4.99 | 0.90 | 10.90 |
| 5.01 x 1, FLAT5 | 0.01 payable | 4.99 | 0.00 | 5.00 |

## 8. Negative and security tests

| Concern | Test |
|---|---|
| Never trust types at the boundary | non-number price/quantity, non-array items, non-object cart/item (`subtotal.test.ts`, `quote.test.ts`) |
| Unknown coupon rejected, not ignored | `coupon.test.ts`, scenario 4 |
| Case-insensitive + trimmed coupon | `coupon.test.ts` "is case-insensitive and trims whitespace" |
| Prototype-key abuse (`constructor`, `__proto__`) as tier or coupon | `loyalty.test.ts`, `coupon.test.ts` |
| Overlong input is not echoed in full in errors | `coupon.test.ts` "rejects overlong garbage" |
| No `eval`/dynamic rule loading | ESLint rules `no-eval`, `no-implied-eval`, `no-new-func`; rules are a fixed `switch`/lookup table |
| Extra/hostile properties ignored | `quote.test.ts` "ignores unexpected extra properties" |
| Prices never negative after discounts | invariant sweep + `clampCents` tests |

## 9. Requirement traceability

| Requirement | Tests |
|---|---|
| `subtotal(items)` price x quantity, quantity 1-99 integer | `subtotal.test.ts` (happy path, quantity boundaries) |
| SAVE10: 10% off subtotal >= 30 | `coupon.test.ts` SAVE10 table; E1, E2; D07-D12 |
| FLAT5: 5 off subtotal > 5 | `coupon.test.ts` FLAT5 table; E3, E4; D13-D18 |
| One coupon per order | single `coupon` field; scenario / "only one coupon applies" test |
| Loyalty silver 5%, gold 10%, after coupon | `loyalty.test.ts`; D03-D18; "loyalty is applied to the amount after the coupon" |
| Shipping free >= 50 after discounts, else 4.99; international 14.99 | `shipping.test.ts`; S1-S4; D11, D17; scenario 1 |
| Tax 18% on discounted subtotal, half-up | `tax.test.ts`; D15, D16; DEF-001 regression |
| Invalid input throws typed error with clear message | `PricingError` + message assertions in every test file |
| `quote(cart)` returns full breakdown | scenario 2 (`toEqual` on the whole breakdown) |
