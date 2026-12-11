/**
 * Multi-company assessment flow is off in production until explicitly enabled.
 * Client code reads NEXT_PUBLIC_MULTI_COMPANY=1; server also accepts MULTI_COMPANY_ENABLED=true.
 */
export function multiCompanyEnabled(): boolean {
  if (process.env.NEXT_PUBLIC_MULTI_COMPANY === "1") return true;
  if (process.env.MULTI_COMPANY_ENABLED?.trim() === "true") return true;
  return false;
}