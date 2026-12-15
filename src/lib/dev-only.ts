/** Dev and test fixtures must never run in production. */
export function isDevFixtureAllowed(): boolean {
  return process.env.NODE_ENV !== "production";
}