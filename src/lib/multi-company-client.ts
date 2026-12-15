/** Browser-visible flag gate for the multi-company assessment path. */
export function multiCompanyEnabledOnClient(): boolean {
  return process.env.NEXT_PUBLIC_MULTI_COMPANY === "1";
}