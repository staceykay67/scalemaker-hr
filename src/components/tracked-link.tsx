"use client";

import Link from "next/link";
import { trackSiteEvent } from "@/lib/analytics";

export function TrackedLink({
  href,
  cta,
  location,
  className,
  children,
}: {
  href: string;
  cta: string;
  location: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() =>
        trackSiteEvent({
          name: "cta_click",
          data: { cta, location },
        })
      }
    >
      {children}
    </Link>
  );
}