export const SITE_ORIGIN = "https://www.scalemakerhr.com";

export const PUBLIC_SITEMAP_PATHS = [
  "/",
  "/about",
  "/approach",
  "/services",
  "/hris",
  "/hris/demo",
  "/contact",
  "/assessment",
  "/sample-report",
  "/coming-next",
  "/faq",
  "/privacy",
  "/terms",
] as const;

export function sitemapEntries(): Array<{ url: string }> {
  return PUBLIC_SITEMAP_PATHS.map((path) => ({
    url: path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`,
  }));
}
