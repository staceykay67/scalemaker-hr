export const BOOKING_TOPIC_OPTIONS = [
  { value: "hris-demo", label: "Scalemaker HRis demo" },
  { value: "consultation", label: "HR consultation" },
  { value: "audit", label: "Comprehensive HR Audit" },
  { value: "hr-services", label: "HR services (general)" },
] as const;

export type BookingTopic = (typeof BOOKING_TOPIC_OPTIONS)[number]["value"];

const TOPIC_SET = new Set<string>(BOOKING_TOPIC_OPTIONS.map((item) => item.value));

const TOPIC_ALIASES: Record<string, BookingTopic> = {
  "hris-demo": "hris-demo",
  hris: "hris-demo",
  "hris-pilot": "hris-demo",
  consultation: "consultation",
  consulting: "consultation",
  audit: "audit",
  "hr-services": "hr-services",
  services: "hr-services",
};

export function readBookingTopic(value: unknown): BookingTopic | "" {
  if (typeof value !== "string") return "";
  const normalized = value.trim().toLowerCase();
  const mapped = TOPIC_ALIASES[normalized];
  if (mapped && TOPIC_SET.has(mapped)) return mapped;
  return "";
}

export function bookingTopicLabel(topic: BookingTopic | ""): string {
  if (!topic) return "";
  return BOOKING_TOPIC_OPTIONS.find((item) => item.value === topic)?.label ?? topic;
}

export function bookingTopicFromSearchParam(param: string | undefined): BookingTopic | "" {
  return readBookingTopic(param ?? "");
}