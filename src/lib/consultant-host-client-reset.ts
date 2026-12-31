import { CONSULT_CONTEXT_KEY } from "@/lib/consult-browser";
import { PROMO_CODE_COOKIE, PROMO_CODE_STORAGE_KEY } from "@/lib/promo-code";
import { PROGRESS_KEY, RESULTS_KEY } from "@/lib/storage";

const LEGACY_PROGRESS_KEY = "smhr-assessment-progress-v2";

/** Clears assessment, results, promo, and consult context so the next client starts clean. */
export function clearConsultantHostClientState() {
  if (typeof window === "undefined") return;
  for (const key of [PROGRESS_KEY, LEGACY_PROGRESS_KEY, RESULTS_KEY, CONSULT_CONTEXT_KEY]) {
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  try {
    window.sessionStorage.removeItem(PROMO_CODE_STORAGE_KEY);
  } catch {
    // ignore
  }
  try {
    document.cookie = `${PROMO_CODE_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  } catch {
    // ignore
  }
}