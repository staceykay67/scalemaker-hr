/** Shareable Stripe promotion codes from ?code= links. */
export const PROMO_CODE_STORAGE_KEY = "smhr-promo-code-v1";
export const PROMO_CODE_COOKIE = "smhr_promo_code";
export const PROMO_CODE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const PROMO_CODE_PATTERN = /^[A-Z0-9_-]{1,40}$/;

export function sanitizePromoCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toUpperCase();
  if (!normalized || !PROMO_CODE_PATTERN.test(normalized)) return null;
  return normalized;
}

export function promoCodeCheckoutNote(code: string): string {
  const safe = sanitizePromoCode(code);
  if (!safe) return "";
  return `Code ${safe} will be applied at checkout.`;
}