import { HRIS_CLIENT_SIGN_IN_URL } from "@/lib/site-contact";

export const SITE_NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/services", label: "HR Services" },
  { href: "/hris", label: "HR Technology" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
] as const;

export const SITE_NAV_ASSESSMENT_CTA = "Complimentary HR Assessment";

export const SITE_NAV_CLIENT_ACCESS = {
  href: HRIS_CLIENT_SIGN_IN_URL,
  label: "Client sign in",
} as const;

export function isSiteNavActive(pathname: string, href: string): boolean {
  const path = (pathname.split("?")[0]?.split("#")[0] || "/").replace(/\/+$/, "") || "/";
  if (href === "/") return path === "/";
  return path === href || path.startsWith(`${href}/`);
}