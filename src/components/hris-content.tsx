import Link from "next/link";
import { BrowserScreenshot } from "@/components/browser-screenshot";
import { buttonVariants } from "@/components/ui/button";
import {
  CERT_FOOTNOTE,
  hrisAudience,
  hrisFaqs,
  hrisFeatures,
  hrisFeaturesHeading,
  hrisHero,
  hrisLawChangeNotes,
  hrisModes,
  hrisOneTeam,
  hrisTwiceAYear,
  hrisWalkthrough,
  type HrisFeature,
} from "@/lib/hris-copy";
import { cn } from "@/lib/utils";

function FeatureBlock({ feature }: { feature: HrisFeature }) {
  return (
    <article className="grid gap-6 lg:grid-cols-2 lg:items-center">
      <div className="min-w-0">
        <h3 className="font-heading text-xl font-semibold text-forest">{feature.title}</h3>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{feature.body}</p>
      </div>
      {feature.image ? (
        <BrowserScreenshot src={feature.image.src} alt={feature.image.alt} />
      ) : null}
    </article>
  );
}

function AssessmentNote({ note }: { note: string }) {
  const [noteBefore, noteAfter] = note.split("complimentary HR Assessment");

  return (
    <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
      {noteBefore}
      <Link href="/assessment" className="font-medium text-forest underline-offset-4 hover:underline">
        complimentary HR Assessment
      </Link>
      {noteAfter}
    </p>
  );
}

export function HrisContent() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
        <div className="min-w-0 max-w-3xl">
          <p className="text-sm font-medium text-sage">{hrisHero.eyebrow}</p>
          <h1 className="mt-2 font-heading text-3xl font-bold text-forest sm:text-4xl">
            {hrisHero.headline}
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">{hrisHero.subhead}</p>
          <div className="mt-6 flex max-w-full flex-col flex-wrap gap-3 sm:flex-row">
            <Link
              href="/hris/demo"
              className={cn(buttonVariants(), "inline-flex h-11 px-5 font-semibold")}
            >
              {hrisHero.primaryCta}
            </Link>
            <Link
              href="/assessment"
              className={cn(
                buttonVariants({ variant: "outline" }),
                "inline-flex h-11 px-5 font-semibold"
              )}
            >
              {hrisHero.secondaryCta}
            </Link>
          </div>
        </div>
        <BrowserScreenshot
          src="/images/hris/01-admin-dashboard-full.png"
          alt="Scalemaker HRis admin dashboard"
          priority
          className="w-full"
        />
      </div>

      <section className="mt-14 max-w-3xl" aria-labelledby="hris-twice-a-year">
        <h2 id="hris-twice-a-year" className="font-heading text-2xl font-bold text-forest">
          {hrisTwiceAYear.heading}
        </h2>
        <div className="mt-4 space-y-4 text-base leading-relaxed text-muted-foreground">
          {hrisTwiceAYear.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>

      <section className="mt-14 max-w-3xl" aria-labelledby="hris-one-team">
        <h2 id="hris-one-team" className="font-heading text-2xl font-bold text-forest">
          {hrisOneTeam.heading}
        </h2>
        <div className="mt-4 space-y-4 text-base leading-relaxed text-muted-foreground">
          {hrisOneTeam.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <ul className="mt-4 list-disc space-y-3 pl-5 text-base leading-relaxed text-muted-foreground">
          {hrisOneTeam.points.map((point) => (
            <li key={point.title}>
              <span className="font-medium text-foreground">{point.title}</span> {point.body}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16 space-y-12" aria-labelledby="hris-features">
        <h2 id="hris-features" className="font-heading text-2xl font-bold text-forest">
          {hrisFeaturesHeading}
        </h2>
        {hrisFeatures.map((feature) => (
          <FeatureBlock key={feature.title} feature={feature} />
        ))}
      </section>

      <section className="mt-14 max-w-3xl" aria-labelledby="hris-modes">
        <h2 id="hris-modes" className="font-heading text-2xl font-bold text-forest">
          {hrisModes.heading}
        </h2>
        <div className="mt-4 space-y-4 text-base leading-relaxed text-muted-foreground">
          {hrisModes.modes.map((mode) => (
            <p key={mode.title}>
              <span className="font-medium text-foreground">{mode.title}</span> {mode.body}
            </p>
          ))}
          <p>{hrisModes.closing}</p>
        </div>
      </section>

      <section className="mt-14 max-w-3xl" aria-labelledby="hris-law-change">
        <h2 id="hris-law-change" className="font-heading text-2xl font-bold text-forest">
          {hrisLawChangeNotes.heading}
        </h2>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          {hrisLawChangeNotes.body}
        </p>
      </section>

      <section className="mt-14 max-w-3xl" aria-labelledby="hris-audience">
        <h2 id="hris-audience" className="font-heading text-2xl font-bold text-forest">
          {hrisAudience.heading}
        </h2>
        <div className="mt-4 space-y-4 text-base leading-relaxed text-muted-foreground">
          {hrisAudience.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      </section>

      <section className="mt-14 max-w-3xl" aria-labelledby="hris-walkthrough">
        <h2 id="hris-walkthrough" className="font-heading text-2xl font-bold text-forest">
          {hrisWalkthrough.heading}
        </h2>
        {hrisWalkthrough.body && (
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">{hrisWalkthrough.body}</p>
        )}
        <div className="mt-6">
          <Link
            href="/hris/demo"
            className={cn(buttonVariants(), "inline-flex h-11 px-5 font-semibold")}
          >
            {hrisHero.primaryCta}
          </Link>
        </div>
        <AssessmentNote note={hrisWalkthrough.note} />
      </section>

      <section className="mt-14 max-w-3xl" aria-labelledby="hris-faq">
        <h2 id="hris-faq" className="font-heading text-2xl font-bold text-forest">
          FAQ
        </h2>
        <div className="mt-4 space-y-6">
          {hrisFaqs.map((item) => (
            <div key={item.question}>
              <h3 className="font-heading text-lg font-semibold text-forest">{item.question}</h3>
              <p className="mt-2 text-base leading-relaxed text-muted-foreground">{item.answer}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-xs text-muted-foreground">*{CERT_FOOTNOTE}</p>
      </section>
    </div>
  );
}