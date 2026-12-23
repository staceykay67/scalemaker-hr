import type { Metadata } from "next";
import Link from "next/link";
import { DemoVideo } from "@/components/demo-video";
import { TrackedLink } from "@/components/tracked-link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "See it for yourself",
  description: "See it for yourself. Scalemaker HRis, using a sample company.",
};

const DEMO_VIDEO_URL = "/videos/scalemaker-hris-overview-v3.mp4";

export default function HrisDemoPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-medium text-sage">Scalemaker HRis</p>
      <h1 className="mt-2 max-w-3xl font-heading text-3xl font-bold text-forest sm:text-4xl">
        See it for yourself
      </h1>

      <div className="mt-10 max-w-4xl">
        {DEMO_VIDEO_URL ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-secondary/40">
            <DemoVideo
              src={DEMO_VIDEO_URL}
              vttSrc="/videos/scalemaker-hris-overview-v3.vtt"
            />
          </div>
        ) : (
          <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-secondary/40" />
        )}
      </div>

      <div className="mt-10 flex flex-col items-start gap-4 sm:flex-row">
        <Link
          href="/assessment"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-11 px-5 font-semibold"
          )}
        >
          Begin the assessment
        </Link>
        <TrackedLink
          href="/book?topic=hris-demo"
          cta="Book HRis demo"
          location="hris_demo"
          className={cn(buttonVariants(), "h-11 px-5 font-semibold")}
        >
          Book a live demo
        </TrackedLink>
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