export const SITE_NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/approach", label: "Approach" },
  { href: "/hris", label: "Scalemaker HRis" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export function isSiteNavActive(pathname: string, href: string): boolean {
  const path = (pathname.split("?")[0]?.split("#")[0] || "/").replace(/\/+$/, "") || "/";
  if (href === "/") return path === "/";
  return path === href || path.startsWith(`${href}/`);
}
