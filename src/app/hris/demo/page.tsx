import type { Metadata } from "next";
import Link from "next/link";
import { HrisDemoPlayer } from "@/components/hris-demo-player";
import { TrackedLink } from "@/components/tracked-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAGE_TITLE = "See Scalemaker HRis in Action";
const PAGE_DESCRIPTION =
  "See how Scalemaker brings recruiting, onboarding, employee records and everyday HR together in one connected platform designed for growing businesses.";

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
};

export default function HrisDemoPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-medium text-sage">Scalemaker HRis</p>
      <h1 className="mt-2 max-w-3xl font-heading text-3xl font-bold text-forest sm:text-4xl">
        {PAGE_TITLE}
      </h1>
      <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">
        {PAGE_DESCRIPTION}
      </p>

      <div className="mt-8 max-w-4xl sm:mt-10">
        <HrisDemoPlayer />
      </div>

      <div className="mt-8 flex flex-col items-start gap-4 sm:mt-10 sm:flex-row sm:flex-wrap sm:items-center">
        <TrackedLink
          href="/book?topic=hris-demo"
          cta="Schedule a personal demonstration"
          location="hris_demo"
          className={cn(buttonVariants(), "h-11 px-5 font-semibold")}
        >
          Schedule a Personal Demonstration
        </TrackedLink>
        <Link
          href="/assessment"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-11 px-5 font-semibold"
          )}
        >
          Take the Complimentary HR Assessment
        </Link>
        <TrackedLink
          href="/contact"
          cta="Contact us"
          location="hris_demo"
          className="inline-flex items-center text-sm font-semibold text-forest underline-offset-4 hover:underline"
        >
          Prefer a written note? Contact us
        </TrackedLink>
      </div>
    </div>
  );
}