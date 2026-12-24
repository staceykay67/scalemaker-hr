import type { Metadata } from "next";
import Link from "next/link";
import { TrackedLink } from "@/components/tracked-link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CERT_FOOTNOTE, GRADUATE_LINE } from "@/lib/hris-copy";
import {
  servicesDifferentiators,
  servicesEngagementShapes,
  servicesFaqs,
  servicesHrProfessionalPrompt,
  servicesWhoWeHelp,
} from "@/lib/pages-copy";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "HR Services",
  description:
    "Strategic HR leadership, HR infrastructure and execution, Comprehensive HR Audits, fractional HR leadership, and Scalemaker HRis technology for growing businesses.",
};

export default function ServicesPage() {
  return (
    <div>
      <section className="bg-forest text-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="text-sm font-medium tracking-wide text-sage">HR Services</p>
          <h1 className="mt-3 max-w-4xl font-heading text-3xl font-bold leading-tight sm:text-5xl">
            More than advice. More than software.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
            We combine experienced HR leadership, practical implementation, and Scalemaker HRis
            technology so your people practices and systems support growth together.
          </p>
          <p className="mt-4 text-sm text-sage sm:text-base">{GRADUATE_LINE}</p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href="/assessment" className={cn(buttonVariants(), "h-12 px-6 font-semibold")}>
              Take the Complimentary HR Assessment
            </Link>
            <TrackedLink
              href="/book?topic=consultation"
              cta="Book consultation"
              location="services_hero"
              className={cn(buttonVariants({ variant: "secondary" }), "h-12 px-6 font-semibold")}
            >
              Book a call
            </TrackedLink>
            <Link
              href="/contact"
              className="inline-flex h-12 items-center text-sm font-semibold text-white underline-offset-4 hover:underline"
            >
              Contact us in writing
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
          {servicesWhoWeHelp.heading}
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {servicesWhoWeHelp.body}
        </p>
        <ul className="mt-6 list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground sm:text-base">
          {servicesWhoWeHelp.bullets.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="border-y bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
            {servicesDifferentiators.heading}
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {servicesDifferentiators.body}
          </p>
          <p className="mt-4 font-heading text-lg font-medium text-forest">
            {servicesDifferentiators.graduateLine}
          </p>
        </div>
      </section>

      <section id="consulting" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
          Strategic HR leadership and execution
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          Practical HR help scoped to what your business needs now. We start with the biggest issues
          first and build only what you need next.
        </p>
        <h3 className="mt-8 font-heading text-lg font-semibold text-forest sm:text-xl">
          {servicesHrProfessionalPrompt.heading}
        </h3>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {servicesHrProfessionalPrompt.body}
        </p>
        <div className="mt-6 space-y-3 text-sm leading-relaxed text-muted-foreground">
          <ul className="list-disc space-y-2 pl-5">
            <li>Periodic HR advisory support for ongoing people questions.</li>
            <li>People-systems foundation projects: policies, records, onboarding, manager practices.</li>
            <li>Manager and internal-HR development.</li>
            <li>Internal HR hiring and transition support when you are ready for your own HR leader.</li>
            <li>Fractional HR leadership for businesses that need more than a project.</li>
          </ul>
        </div>
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
          When you add Scalemaker HR consulting, your HR professional is certified by HRCI or SHRM.*
        </p>
      </section>

      <section id="hris" className="border-y bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
            Scalemaker HRis
          </h2>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Our HR platform for growing businesses: records, time, hiring, onboarding, compliance
            tracking, and employee self-service in one place, set up with you.
          </p>
          <Link
            href="/hris"
            className="mt-6 inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
          >
            Explore HR Technology
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">
          Flexible ways to work together
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          We agree on scope in writing before work begins. We do not publish standard rates on the
          website.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {servicesEngagementShapes.map((shape) => (
            <Card key={shape.title}>
              <CardHeader>
                <CardTitle className="text-lg">{shape.title}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm leading-relaxed text-muted-foreground">
                {shape.body}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-t bg-secondary/40">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="font-heading text-2xl font-bold text-forest sm:text-3xl">FAQ</h2>
          <div className="mt-8 space-y-6">
            {servicesFaqs.map((item) => (
              <div key={item.question}>
                <p className="font-semibold text-forest">{item.question}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.answer}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-xs text-muted-foreground">*{CERT_FOOTNOTE}</p>
        </div>
      </section>
    </div>
  );
}