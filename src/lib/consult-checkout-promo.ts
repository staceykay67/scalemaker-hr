import { sanitizePromoCode } from "@/lib/promo-code";

export type ResolvedCheckoutPromo =
  | { mode: "discount"; promotionCodeId: string; code: string }
  | { mode: "manual_entry"; code: string | null };

export type PromoCodeLookup = (code: string) => Promise<{ id: string } | null>;

let lookupForTests: PromoCodeLookup | null = null;

export function setPromoCodeLookupForTests(lookup: PromoCodeLookup | null) {
  lookupForTests = lookup;
}

export function promoCodeLookupForTests(): PromoCodeLookup | null {
  return lookupForTests;
}

export async function resolveCheckoutPromo(input: {
  rawCode: unknown;
  stripeConfigured: boolean;
  lookup?: PromoCodeLookup;
}): Promise<ResolvedCheckoutPromo> {
  const code = sanitizePromoCode(input.rawCode);
  if (!code) {
    return { mode: "manual_entry", code: null };
  }

  const lookup = input.lookup ?? lookupForTests;
  if (lookup) {
    try {
      const match = await lookup(code);
      if (match?.id) {
        return { mode: "discount", promotionCodeId: match.id, code };
      }
    } catch {
      console.info("Consult checkout promotion lookup failed; using manual entry at checkout.");
    }
  }

  if (!input.stripeConfigured && !lookup) {
    console.info(`Consult checkout promotion code (no Stripe key): ${code}`);
  }

  return { mode: "manual_entry", code };
}