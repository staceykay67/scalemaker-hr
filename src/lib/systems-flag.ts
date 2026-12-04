/**
 * "Map your HR tools" is on for preview and local runs, and off in production
 * unless SYSTEMS_MAP_ENABLED=true. Preview, development, and unset local runs
 * stay on unless SYSTEMS_MAP_ENABLED=false.
 */
export function systemsMapEnabled(): boolean {
  const flag = process.env.SYSTEMS_MAP_ENABLED?.trim();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return process.env.VERCEL_ENV !== "production";
}
