/** Shared employee-count bands for contact and self-serve booking. */
export const EMPLOYEE_BAND_OPTIONS = [
  "1 to 9",
  "10 to 24",
  "25 to 49",
  "50 to 99",
  "100 to 149",
  "150 to 199",
  "200 or more",
] as const;

export type EmployeeBand = (typeof EMPLOYEE_BAND_OPTIONS)[number];

export function readEmployeeBand(value: unknown): EmployeeBand | "" {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  return (EMPLOYEE_BAND_OPTIONS as readonly string[]).includes(trimmed)
    ? (trimmed as EmployeeBand)
    : "";
}