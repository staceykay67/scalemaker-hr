export const CONSULT_CONTEXT_KEY = "smhr-consult-checkout-v1";

export type ConsultContext = {
  assessmentId: string;
  email: string;
  name: string;
};

export function saveConsultContext(input: ConsultContext) {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(input);
  window.sessionStorage.setItem(CONSULT_CONTEXT_KEY, raw);
  window.localStorage.setItem(CONSULT_CONTEXT_KEY, raw);
}

export function loadConsultContext(): ConsultContext | null {
  if (typeof window === "undefined") return null;
  for (const store of [window.sessionStorage, window.localStorage]) {
    try {
      const raw = store.getItem(CONSULT_CONTEXT_KEY);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<ConsultContext>;
      if (typeof parsed.assessmentId !== "string" || !parsed.assessmentId.trim()) continue;
      return {
        assessmentId: parsed.assessmentId.trim(),
        email: typeof parsed.email === "string" ? parsed.email.trim() : "",
        name: typeof parsed.name === "string" ? parsed.name.trim() : "",
      };
    } catch {
      continue;
    }
  }
  return null;
}
