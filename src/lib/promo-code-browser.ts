import {
  PROMO_CODE_COOKIE,
  PROMO_CODE_COOKIE_MAX_AGE_SECONDS,
  PROMO_CODE_STORAGE_KEY,
  sanitizePromoCode,
} from "@/lib/promo-code";

export function savePromoCode(code: string) {
  if (typeof window === "undefined") return;
  const safe = sanitizePromoCode(code);
  if (!safe) return;
  window.sessionStorage.setItem(PROMO_CODE_STORAGE_KEY, safe);
  document.cookie = `${PROMO_CODE_COOKIE}=${encodeURIComponent(safe)}; path=/; max-age=${PROMO_CODE_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
}

export function loadPromoCode(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const fromSession = window.sessionStorage.getItem(PROMO_CODE_STORAGE_KEY);
    const sessionCode = sanitizePromoCode(fromSession ?? "");
    if (sessionCode) return sessionCode;
  } catch {
    // ignore
  }
  try {
    const match = document.cookie.match(new RegExp(`(?:^|; )${PROMO_CODE_COOKIE}=([^;]*)`));
    if (!match?.[1]) return null;
    return sanitizePromoCode(decodeURIComponent(match[1]));
  } catch {
    return null;
  }
}

/** Read ?code= from the current URL and persist when valid. */
export function capturePromoCodeFromLocation(search: string) {
  const code = sanitizePromoCode(new URLSearchParams(search).get("code"));
  if (code) savePromoCode(code);
  return code;
}