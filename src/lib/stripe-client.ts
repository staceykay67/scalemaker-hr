import Stripe from "stripe";

let cached: { key: string; client: Stripe } | null = null;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set.");
  }
  if (!cached || cached.key !== key) {
    cached = { key, client: new Stripe(key, { typescript: true }) };
  }
  return cached.client;
}

export function resetStripeForTests() {
  cached = null;
}
