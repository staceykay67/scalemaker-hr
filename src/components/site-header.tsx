"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  isSiteNavActive,
  SITE_NAV_ASSESSMENT_CTA,
  SITE_NAV_CLIENT_ACCESS,
  SITE_NAV_LINKS,
} from "@/lib/site-nav";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || "/";

  return (
    <header className="border-b bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center" onClick={() => setOpen(false)}>
          <Image
            src="/logo-horizontal-light.png"
            alt="Scalemaker HR"
            width={280}
            height={56}
            className="h-10 w-auto sm:h-12"
            priority
          />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {SITE_NAV_LINKS.map((link) => {
            const active = isSiteNavActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  buttonVariants({ variant: "ghost" }),
                  "h-10 px-3 text-sm",
                  active &&
                    "font-semibold text-forest underline decoration-forest decoration-2 underline-offset-8"
                )}
              >
                {link.label}
              </Link>
            );
          })}
          <a
            href={SITE_NAV_CLIENT_ACCESS.href}
            className={cn(buttonVariants({ variant: "ghost" }), "h-10 px-3 text-sm")}
            target="_blank"
            rel="noopener noreferrer"
          >
            {SITE_NAV_CLIENT_ACCESS.label}
          </a>
          <Link
            href="/assessment"
            className={cn(
              buttonVariants({ variant: "default" }),
              "ml-2 h-10 px-4 text-sm font-semibold"
            )}
          >
            {SITE_NAV_ASSESSMENT_CTA}
          </Link>
        </nav>
        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-lg border lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t bg-white px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-2" aria-label="Mobile">
            {SITE_NAV_LINKS.map((link) => {
              const active = isSiteNavActive(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm",
                    active
                      ? "font-semibold text-forest underline decoration-forest decoration-2 underline-offset-4"
                      : "font-medium hover:bg-muted"
                  )}
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              );
            })}
            <a
              href={SITE_NAV_CLIENT_ACCESS.href}
              className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-muted"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpen(false)}
            >
              {SITE_NAV_CLIENT_ACCESS.label}
            </a>
            <Link
              href="/assessment"
              className={cn(
                buttonVariants({ variant: "default" }),
                "mt-2 h-11 justify-center font-semibold"
              )}
              onClick={() => setOpen(false)}
            >
              {SITE_NAV_ASSESSMENT_CTA}
            </Link>
          </nav>
        </div>
      )}
    </header>
  );
}