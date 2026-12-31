import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { parseCheckoutRequest, setConsultSessionCreatorForTests } from "@/lib/consult-checkout";
import { runHostedAwareCheckout } from "@/lib/consultant-host-checkout";
import { MemoryConsultStore } from "@/lib/consult-store";

describe("hosted-aware checkout", () => {
  const expired: string[] = [];

  afterEach(() => {
    setConsultSessionCreatorForTests(null);
    expired.length = 0;
  });

  it("expires the previous open session before creating a new one", async () => {
    const store = new MemoryConsultStore();
    await store.upsertPending({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      customerName: "Jordan Lee",
      stripeSessionId: "cs_old_open",
      selectedAreas: ["foundation", "hiring"],
      amountCents: 24900,
    });
    const parsed = parseCheckoutRequest({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      areas: ["foundation", "hiring"],
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const result = await runHostedAwareCheckout(
      parsed,
      { hostDiscount: { mode: "full" } },
      {
        store,
        origin: "http://localhost:43127",
        createSession: async () => ({
          id: "cs_new_open",
          url: "https://checkout.stripe.com/c/pay/cs_new_open",
        }),
        expireSession: async (id) => {
          expired.push(id);
        },
        hostedSession: true,
      }
    );
    assert.equal(result.ok, true);
    assert.deepEqual(expired, ["cs_old_open"]);
  });

  it("returns a permission error when complimentary discount needs Stripe write scopes", async () => {
    const parsed = parseCheckoutRequest({
      assessmentId: "assessment-12345678",
      email: "jordan@example.com",
      name: "Jordan Lee",
      areas: ["foundation", "hiring"],
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;
    const result = await runHostedAwareCheckout(
      parsed,
      { hostDiscount: { mode: "complimentary" } },
      {
        store: new MemoryConsultStore(),
        origin: "http://localhost:43127",
        createSession: async () => ({ id: "cs_x", url: "https://checkout.stripe.com/c/pay/cs_x" }),
        expireSession: async () => undefined,
        hostedSession: true,
      }
    );
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.code, "stripe_promo_permissions");
  });
});