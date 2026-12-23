import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkoutSessionAmountDiscountCents,
  checkoutSessionAmountTotalCents,
  isCheckoutPaymentComplete,
} from "@/lib/stripe-checkout-payment";

describe("stripe checkout payment helpers", () => {
  it("treats paid and no_payment_required as complete", () => {
    assert.equal(isCheckoutPaymentComplete("paid"), true);
    assert.equal(isCheckoutPaymentComplete("no_payment_required"), true);
    assert.equal(isCheckoutPaymentComplete("unpaid"), false);
  });

  it("reads amount_total and discount from a session object", () => {
    assert.equal(checkoutSessionAmountTotalCents({ amount_total: 0 }), 0);
    assert.equal(checkoutSessionAmountTotalCents({ amount_total: null }), null);
    assert.equal(
      checkoutSessionAmountDiscountCents({
        total_details: { amount_discount: 24900, amount_shipping: 0, amount_tax: 0 },
      }),
      24900
    );
  });
});