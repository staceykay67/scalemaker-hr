export const CONTACT_INTEREST_OPTIONS = [
  { value: "consulting", label: "Consulting" },
  { value: "hris", label: "Scalemaker HRis" },
  { value: "ats", label: "ATS" },
  { value: "timekeeping", label: "Time Keeping" },
] as const;

export type ContactInterestValue = (typeof CONTACT_INTEREST_OPTIONS)[number]["value"];

const ALIASES: Record<string, ContactInterestValue | "both"> = {
  consulting: "consulting",
  hris: "hris",
  "scalemaker hris": "hris",
  "scalemaker hris (hris)": "hris",
  ats: "ats",
  timekeeping: "timekeeping",
  "time keeping": "timekeeping",
  "time-keeping": "timekeeping",
  both: "both",
};

function addInterest(selected: Set<ContactInterestValue>, value: ContactInterestValue | "both") {
  if (value === "both") {
    selected.add("consulting");
    selected.add("hris");
    return;
  }
  selected.add(value);
}

export function readContactInterests(value: unknown): ContactInterestValue[] {
  const parts: string[] = [];
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === "string") parts.push(item);
    }
  } else if (typeof value === "string") {
    parts.push(...value.split(/[,;]/));
  }

  const selected = new Set<ContactInterestValue>();
  for (const part of parts) {
    const mapped = ALIASES[part.trim().toLowerCase()];
    if (mapped) addInterest(selected, mapped);
  }

  return CONTACT_INTEREST_OPTIONS.map((option) => option.value).filter((option) =>
    selected.has(option)
  );
}

export function formatContactInterests(value: unknown): string {
  return readContactInterests(value)
    .map((option) => CONTACT_INTEREST_OPTIONS.find((item) => item.value === option)?.label ?? option)
    .join(", ");
}
