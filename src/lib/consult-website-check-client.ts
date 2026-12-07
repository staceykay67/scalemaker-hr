export const WEBSITE_CHECK_DEBOUNCE_MS = 800;

export type WebsiteCheckState = "idle" | "checking" | "reachable" | "unreachable";

export async function requestConsultWebsiteCheck(
  website: string,
  signal?: AbortSignal
): Promise<{ reachable: boolean; warning?: string }> {
  const response = await fetch("/api/consult/website-check", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ website }),
    signal,
  });
  const body = (await response.json()) as {
    reachable?: boolean;
    warning?: string;
    rateLimited?: boolean;
  };
  if (response.status === 429 || body.rateLimited) {
    return { reachable: true };
  }
  if (!response.ok) {
    return { reachable: true };
  }
  if (body.reachable === false) {
    return {
      reachable: false,
      warning: body.warning ?? "We couldn't find that website. Please double-check it.",
    };
  }
  return { reachable: true };
}