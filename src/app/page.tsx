import type { Metadata } from "next";
import Link from "next/link";
import { TrackedLink } from "@/components/tracked-link";
import { BrowserScreenshot } from "@/components/browser-screenshot";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  SAMPLE_AREA_SCORES,
  SAMPLE_OVERALL_BAND,
  SAMPLE_OVERALL_PERCENT,
  SCORE_BAND_LEGEND,
} from "@/lib/assessment-sample-preview";
import { CtaBand } from "@/components/cta-band";
import { CATEGORIES } from "@/lib/assessment-data";
import { SITE_ORIGIN } from "@/lib/site-sitemap";
import {
  ASSESSMENT_SPOTLIGHT,
  BRAND_TAGLINE,
  CORE_CAPABILITIES,
  CREDIBILITY_STRIP,
  FINAL_CONVERSION,
  GROWTH_CHALLENGES,
  HOMEPAGE_HERO,
  HOW_WE_WORK_STEPS,
  HRIS_SHOWCASE,
} from "@/lib/marketing-copy";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "HR consulting and HR technology for growing businesses",
  description:
    "Scalemaker HR combines strategic HR leadership, practical implementation, and Scalemaker HRis technology. Take the Complimentary HR Assessment to see how ready your business is for its next stage of growth.",
  openGraph: {
    title: "Scalemaker HR | HR consulting and HR technology for growing businesses",
    description:
      "Strategic HR leadership, practical solutions, and Scalemaker HRis technology for growing businesses.",
    url: SITE_ORIGIN,
    siteName: "Scalemaker HR",
    type: "website",
  },
};

export default function HomePage() {
  return (
    <div>
      <section className="bg-forest text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <h1 className="font-heading text-3xl font-bold leading-tight sm:text-5xl">
              {HOMEPAGE_HERO.headline}
            </h1>
            <div className="mt-4 space-y-4 text-base leading-relaxed text-white/85 sm:text-lg">
              {HOMEPAGE_HERO.supportingLines.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
            <div className="mt-8 flex flex-col gap-3">
              <p className="text-sm leading-relaxed text-sage sm:text-base">
                {HOMEPAGE_HERO.assessmentDiscoverLine}
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Link
                  href="/assessment"
                  className={cn(
                    buttonVariants(),
                    "h-12 border-white bg-white px-6 font-semibold text-forest hover:bg-white/90"
                  )}
                >
                  {HOMEPAGE_HERO.primaryCta}
                </Link>
                <Link
                  href="/hris/demo"
                  className={cn(
                    buttonVariants({ variant: "outline" }),
                    "h-12 border-white/40 bg-transparent px-6 font-semibold text-white hover:bg-white/10 hover:text-white"
                  )}
                >
                  {HOMEPAGE_HERO.secondaryCta}
                </Link>
              </div>
            </div>
          </div>
          <BrowserScreenshot
            src="/images/hris/01-admin-dashboard-full.png"
            alt="Scalemaker HRis admin dashboard"
            priority
            className="text-white/80 [&_figcaption]:text-white/70"
          />
        </div>
      </section>

      <section
        className="border-b bg-secondary/50"
        aria-label="Credentials and experience"
      >
        <CredibilityStrip />
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="max-w-3xl font-heading text-2xl font-bold text-forest sm:text-3xl">
          {GROWTH_CHALLENGES.heading}
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {GROWTH_CHALLENGES.intro}
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GROWTH_CHALLENGES.cards.map((item) => (
            <Card key={item.question}>
              <CardHeader className="space-y-2">
                <CardTitle className="text-base leading-snug">{item.question}</CardTitle>
                <p className="text-xs font-semibold uppercase tracking-wide text-sage">
                  {item.category}
                </p>
              </CardHeader>
              <CardContent className="text-sm leading-relaxed text-muted-foreground">
                {item.body}
              </CardContent>
            </Card>
          ))}
        </div>
        <CtaBand
          embedded
          title={GROWTH_CHALLENGES.transition.title}
          body={GROWTH_CHALLENGES.transition.body}
          label={GROWTH_CHALLENGES.transition.cta}
        />
      </section>

      <section className="border-y bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
            {CORE_CAPABILITIES.heading}
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {CORE_CAPABILITIES.intro}
          </p>
          <div className="mt-8 grid gap-4 lg:grid-cols-3">
            {CORE_CAPABILITIES.pillars.map((pillar) => (
              <Card key={pillar.title} className="flex flex-col">
                <CardHeader>
                  <CardTitle>{pillar.title}</CardTitle>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-4 text-sm leading-relaxed text-muted-foreground">
                  <p>{pillar.body}</p>
                  <Link
                    href={pillar.href}
                    className="mt-auto inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
                  >
                    {pillar.linkLabel}
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="max-w-3xl font-heading text-2xl font-bold text-forest sm:text-3xl">
          {ASSESSMENT_SPOTLIGHT.heading}
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {ASSESSMENT_SPOTLIGHT.body}
        </p>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          {ASSESSMENT_SPOTLIGHT.detail}
        </p>
        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-sage">
                {ASSESSMENT_SPOTLIGHT.illustrativeLabel}
              </p>
              <p className="text-sm font-medium text-forest">{SAMPLE_OVERALL_BAND}</p>
              <p className="font-heading text-4xl font-bold text-forest">
                {SAMPLE_OVERALL_PERCENT}%
              </p>
              <p className="text-sm text-muted-foreground">
                Overall People &amp; Growth Readiness Score (example)
              </p>
              <ul className="space-y-3">
                {CATEGORIES.map((category) => {
                  const sample = SAMPLE_AREA_SCORES[category.id];
                  return (
                    <li key={category.id}>
                      <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
                        <span className="font-medium text-foreground">{category.name}</span>
                        <span className="text-muted-foreground">
                          {sample.percent}% · {sample.band}
                        </span>
                      </div>
                      <Progress value={sample.percent} className="h-2" />
                    </li>
                  );
                })}
              </ul>
              <ul className="space-y-1 text-xs text-muted-foreground">
                {SCORE_BAND_LEGEND.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <div className="flex flex-col justify-center gap-4">
            <Link
              href="/assessment"
              className={cn(buttonVariants(), "inline-flex h-12 px-6 font-semibold")}
            >
              {ASSESSMENT_SPOTLIGHT.cta}
            </Link>
            <Link
              href="/sample-report"
              className="text-sm font-semibold text-forest underline-offset-4 hover:underline"
            >
              View full sample report layout
            </Link>
          </div>
        </div>
      </section>

      <section className="border-y bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
            How we work
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            You can start at any step. Not every business needs every service.
          </p>
          <ol className="mt-10 flex flex-col gap-6 lg:flex-row lg:gap-4">
            {HOW_WE_WORK_STEPS.map((item) => (
              <li key={item.step} className="flex-1 rounded-xl border bg-white p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-sage">
                  Step {item.step}
                </p>
                <h3 className="mt-2 font-heading text-lg font-semibold text-forest">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="max-w-3xl font-heading text-2xl font-bold text-forest sm:text-3xl">
          {HRIS_SHOWCASE.heading}
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {HRIS_SHOWCASE.body}
        </p>
        <div className="mt-10 grid items-start gap-8 md:grid-cols-2">
          <BrowserScreenshot
            src="/images/hris/13-applicant-pipeline.png"
            alt="Recruiting pipeline in Scalemaker HRis"
            className="[&_img]:max-h-[28rem] [&_img]:w-full [&_img]:object-contain"
          />
          <BrowserScreenshot
            src="/images/hris/23-mobile-my-desk-home.png"
            alt="Employee self-service on mobile in Scalemaker HRis"
            className="mx-auto max-w-xs [&_img]:max-h-[28rem] [&_img]:w-full [&_img]:object-contain"
          />
        </div>
        <div className="mt-8 flex flex-wrap gap-4">
          <TrackedLink
            href="/hris/demo"
            cta={HRIS_SHOWCASE.primaryCta}
            location="home_hris_showcase"
            className={cn(buttonVariants(), "h-12 px-6 font-semibold")}
          >
            {HRIS_SHOWCASE.primaryCta}
          </TrackedLink>
          <TrackedLink
            href="/book?topic=hris-demo"
            cta="Book HRis demo"
            location="home_hris_showcase"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-12 px-6 font-semibold"
            )}
          >
            Book a demo call
          </TrackedLink>
          <Link
            href="/hris"
            className={cn(
              buttonVariants({ variant: "outline" }),
              "h-12 px-6 font-semibold"
            )}
          >
            {HRIS_SHOWCASE.secondaryCta}
          </Link>
        </div>
      </section>

      <section className="bg-forest text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="max-w-3xl font-heading text-2xl font-bold sm:text-3xl">
            {FINAL_CONVERSION.heading}
          </h2>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
            {FINAL_CONVERSION.body}
          </p>
          <p className="mt-4 text-sm text-sage">{BRAND_TAGLINE}</p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/assessment"
              className={cn(
                buttonVariants(),
                "h-12 border-white bg-white px-6 font-semibold text-forest hover:bg-white/90"
              )}
            >
              {FINAL_CONVERSION.primaryCta}
            </Link>
            <TrackedLink
              href="/book"
              cta={FINAL_CONVERSION.secondaryCta}
              location="home_final"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "h-12 border-white/40 bg-transparent px-6 font-semibold text-white hover:bg-white/10 hover:text-white"
              )}
            >
              {FINAL_CONVERSION.secondaryCta}
            </TrackedLink>
          </div>
        </div>
      </section>
    </div>
  );
}

function CredibilityStrip() {
  return (
    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-6 text-center text-sm text-forest sm:px-6 sm:text-base">
      <span className="font-semibold">{CREDIBILITY_STRIP.experience}</span>
      <span>{CREDIBILITY_STRIP.credentials}</span>
      <span>{CREDIBILITY_STRIP.background}</span>
    </div>
  );
}