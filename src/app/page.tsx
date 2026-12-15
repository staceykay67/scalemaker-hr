import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CtaBand } from "@/components/cta-band";
import { AUDIENCE_PHRASE, GRADUATE_LINE, ONE_TEAM_BAND, STEADY_PARTNER, TEAM_LOCATION } from "@/lib/hris-copy";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <div>
      <section className="bg-forest text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="text-sm font-medium tracking-wide text-sage">
            A people-systems and organizational-effectiveness partner
          </p>
          <h1 className="mt-3 max-w-4xl font-heading text-3xl font-bold leading-tight sm:text-5xl">
            Your business is growing. Your HR should grow with it.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
            Experienced HR leadership, practical people systems, and technology built for growing businesses. Get the support you need without building a full HR department.
          </p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <Link
              href="/assessment"
              className="rounded-xl bg-white px-5 py-5 text-forest"
            >
              <span className="block font-heading text-lg font-semibold">
                Explore your HR readiness
              </span>
              <span className="mt-2 block text-sm leading-relaxed text-forest/80">
                Complimentary, about 10 minutes. 18 statements across six areas. Instant scored results, yours to keep.
              </span>
              <span className="mt-2 block text-xs leading-relaxed text-forest/70">
                Developed by Stacey Kay, MHR, SPHR, SHRM-SCP, from more than two decades of leading HR in multi-site healthcare organizations.*
              </span>
            </Link>
            <Link
              href="/contact"
              className="rounded-xl bg-white px-5 py-5 text-forest"
            >
              <span className="block font-heading text-lg font-semibold">
                Talk with Scalemaker
              </span>
              <span className="mt-2 block text-sm leading-relaxed text-forest/80">
                Discuss your business and what you need.
              </span>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
          The problems we help you see clearly
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          As a business grows, informal people practices start to strain.
          Owners absorb employee issues. Managers inherit HR work they were
          never prepared to do. Policies, records, hiring, and performance
          conversations become inconsistent. We do not begin with a catalog of
          HR tasks. We begin with whether your current approach is still
          enough, and what would actually help next.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Owner overload",
              body: "Too much people work still sits with the owner or one key employee, leaving less time to run and grow the business.",
            },
            {
              title: "Inconsistent practices",
              body: "Hiring, onboarding, performance, and documentation vary by manager or location, which creates frustration and avoidable risk.",
            },
            {
              title: "Growth outpacing systems",
              body: "What worked at a smaller size does not reliably repeat as you add employees, locations, or complexity.",
            },
          ].map((item) => (
            <Card key={item.title}>
              <CardHeader>
                <CardTitle>{item.title}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm leading-relaxed text-muted-foreground">
                {item.body}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
            Who Scalemaker HR helps
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            We work with {AUDIENCE_PHRASE}. {TEAM_LOCATION} HR often sits with the owner, an
            office manager, or several people at once, and still runs on
            spreadsheets, paper, and memory.
          </p>
          <div className="mt-8">
            <Card>
              <CardHeader>
                <CardTitle>This is a good fit when</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                <ul className="list-disc space-y-2 pl-5">
                  <li>HR currently sits with the owner, an office manager, or several people at once.</li>
                  <li>You&apos;re adding employees, locations, or services, and the informal approach is starting to break.</li>
                </ul>
              </CardContent>
            </Card>
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
              {STEADY_PARTNER}
            </p>
          </div>
        </div>
      </section>

      <section className="border-y bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="max-w-3xl font-heading text-2xl font-bold text-forest sm:text-3xl">
            {ONE_TEAM_BAND.heading}
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {ONE_TEAM_BAND.body}
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Consulting</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                <p>
                  Experienced HR guidance, from a focused project or periodic advice up to fractional HR leadership.
                </p>
                <Link
                  href="/services#consulting"
                  className="inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
                >
                  See consulting
                </Link>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Scalemaker HRis</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                <p>
                  Scalemaker HRis (HRIS), our HR platform for small businesses: records, time, hiring, onboarding and more in one place, set up with you. Available on its own.
                </p>
                <Link
                  href="/services#hris"
                  className="inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
                >
                  See Scalemaker HRis
                </Link>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Both</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
                <p>
                  Consulting and Scalemaker HRis together, so the practices we build with you run the same way every day.
                </p>
                <Link
                  href="/services#both"
                  className="inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
                >
                  See both
                </Link>
              </CardContent>
            </Card>
          </div>
          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Every client also gets law-change awareness notes to review with their own counsel, and our library of generic federal-baseline policies to use as a starting point.
          </p>
          <Link
            href={ONE_TEAM_BAND.linkHref}
            className="mt-6 inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
          >
            {ONE_TEAM_BAND.linkLabel}
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
          Start with the assessment
        </h2>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            The People &amp; Growth Readiness Assessment is complimentary and takes about 10 minutes. It covers 18 statements across six key areas. Once finished, you&apos;ll receive an overall score, results across six key areas, and recommended next steps, on screen and by email.
          </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            {
              title: "Overall Readiness Score",
              body: "Your People & Growth Readiness Score is calculated from your responses to 18 statements across six key areas of your business.",
            },
            {
              title: "Six Key Areas",
              body: "See how your business measures up in six essential areas: foundation and compliance, leadership, hiring and retention, employee relations, HR systems, and growth readiness.",
            },
            {
              title: "Clear Next Steps",
              body: "Receive practical recommendations based on your results, so you can see where to focus next.",
            },
          ].map((item) => (
            <Card key={item.title}>
              <CardHeader>
                <CardTitle>{item.title}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm leading-relaxed text-muted-foreground">
                {item.body}
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link
            href="/assessment"
            className={cn(
              buttonVariants(),
              "inline-flex h-12 px-6 font-semibold"
            )}
          >
            Begin the assessment
          </Link>
          <Link
            href="/contact"
            className="inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
          >
            Prefer to talk first? Contact us
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
        <p className="font-heading text-xl font-medium text-forest sm:text-2xl">
          {GRADUATE_LINE}
        </p>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="max-w-3xl font-heading text-2xl font-bold text-forest sm:text-3xl">
          Experienced HR leadership. Built for small business.
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Scalemaker HR was founded by Stacey Kay, MHR, SPHR, SHRM-SCP,* who brings more than 25 years of HR experience to businesses that need practical solutions, not another layer of complexity.
        </p>
        <Link
          href="/about"
          className="mt-6 inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
        >
          About Scalemaker HR
        </Link>
      </section>

      <CtaBand
        title="Building better organizations for what comes next."
        body={`${GRADUATE_LINE}\n\nStacey Kay, MHR, SPHR, SHRM-SCP,* works with growing businesses to strengthen people systems and leadership capability so the organization can operate and grow with less strain on the owner.`}
      />
    </div>
  );
}
