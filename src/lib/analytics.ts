type AssessmentCompletedData = {
  scoreBand?: string;
};

type BookingAnalyticsData = {
  topic?: string;
  employeeBand?: string;
};

type ContactAnalyticsData = {
  topic?: string;
  employeeBand?: string;
};

type CtaAnalyticsData = {
  cta: string;
  location: string;
};

export type SiteAnalyticsEvent =
  | { name: "assessment_started" }
  | { name: "assessment_completed"; data: AssessmentCompletedData }
  | { name: "demo_video_play" }
  | { name: "demo_video_complete" }
  | { name: "booking_code_sent"; data: BookingAnalyticsData }
  | { name: "booking_verified"; data: BookingAnalyticsData }
  | { name: "contact_submit"; data: ContactAnalyticsData }
  | { name: "cta_click"; data: CtaAnalyticsData };

let trackImpl: ((name: string, data?: Record<string, string>) => void) | null = null;

/** Test hook: inject a mock tracker without loading @vercel/analytics. */
export function setAnalyticsTrackForTests(
  impl: ((name: string, data?: Record<string, string>) => void) | null
): void {
  trackImpl = impl;
}

function sanitizeAnalyticsData(
  data?: Record<string, string | undefined>
): Record<string, string> | undefined {
  if (!data) return undefined;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === "string" && value.trim()) out[key] = value.trim().slice(0, 80);
  }
  return Object.keys(out).length ? out : undefined;
}

export function trackSiteEvent(event: SiteAnalyticsEvent): void {
  if (typeof window === "undefined") return;

  const payload =
    "data" in event
      ? sanitizeAnalyticsData(event.data as Record<string, string | undefined>)
      : undefined;

  if (trackImpl) {
    trackImpl(event.name, payload);
    return;
  }

  void import("@vercel/analytics")
    .then(({ track }) => {
      track(event.name, payload);
    })
    .catch(() => {
      // Analytics package optional in tests and offline builds.
    });
}