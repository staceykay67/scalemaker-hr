import type { Metadata } from "next";
import Link from "next/link";
import { EvidenceLabelsFootnote, EvidenceTag } from "@/components/evidence-tag";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CATEGORIES } from "@/lib/assessment-data";
import { RESULTS_CAVEAT } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";

export const metadata: Metadata = {
  title: {
    absolute:
      "Sample report: People & Growth Readiness Assessment | Scalemaker HR",
  },
  description:
    "See what a completed Scalemaker HR assessment result looks like, using example scores for a fictional company.",
};

const SAMPLE_AREAS: Record<
  string,
  { percent: number; band: string; lowest?: boolean }
> = {
  foundation: { percent: 73, band: "Developing" },
  leadership: { percent: 60, band: "Growth Constrained" },
  hiring: { percent: 53, band: "Growth Constrained", lowest: true },
  performance: { percent: 67, band: "Developing" },
  systems: { percent: 60, band: "Growth Constrained" },
  growth: { percent: 80, band: "Scale Ready" },
};

export default function SampleReportPage() {
  return (
    <div>
      <div className="border-b border-sage/30 bg-[#E8EDE3] px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 text-sm text-forest">
          <span className="rounded bg-white/80 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-forest">
            Sample
          </span>
          <span>
            Sample report: Amphibian is a fictional company and all scores are example data.
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <p className="text-sm font-medium text-sage">
          People &amp; Growth Readiness Assessment
        </p>
        <h1 className="mt-2 font-heading text-3xl font-bold text-forest">
          Amphibian&apos;s results (sample)
        </h1>
        <p className="mt-2 text-muted-foreground">Amphibian, a fictional small business</p>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          This page shows what your results look like after you finish the assessment. It uses the
          same layout, six areas and scoring bands as a real result. Only the company and the scores
          are made up.
        </p>

        <Card className="mt-8">
          <CardContent className="space-y-3 pt-2">
            <p className="text-sm font-medium text-sage">Developing</p>
            <EvidenceTag />
            <p className="font-heading text-5xl font-bold text-forest">66%</p>
            <p className="text-sm text-muted-foreground">
              Overall People &amp; Growth Readiness Score
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">{RESULTS_CAVEAT}</p>
            <p className="text-xs text-muted-foreground">Example data for a fictional company.</p>
          </CardContent>
        </Card>

        <section className="mt-10 space-y-4 text-sm leading-relaxed text-foreground">
          <h2 className="font-heading text-xl font-semibold text-forest">
            What your score means
          </h2>
          <p>
            Each score is a percentage of the points available from the answers given. A higher
            percentage means the answers described those practices as more consistent and more in
            place.
          </p>
          <p>
            Your score is self-reported. It comes from how you answer 18 short statements, so it
            reflects your own view of the business today.
          </p>
          <p>
            It is a starting point, not an audit. It helps you see strengths and areas worth a closer
            look. It does not check your documents or practices, and it is not a compliance rating.
          </p>
          <ul className="space-y-1 text-sm text-muted-foreground">
            <li>80% and above: Scale Ready</li>
            <li>65% to 79%: Developing</li>
            <li>45% to 64%: Growth Constrained</li>
            <li>Below 45%: Foundation at Risk</li>
          </ul>
        </section>

        <section className="mt-10">
          <h2 className="font-heading text-xl font-semibold text-forest">
            Results in six key areas
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Example data for Amphibian, a fictional company.
          </p>
          <div className="mt-4 space-y-4">
            {CATEGORIES.map((category) => {
              const sample = SAMPLE_AREAS[category.id];
              return (
                <div key={category.id}>
                  <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{category.name}</p>
                      {sample.lowest ? (
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Lowest score
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <p className="text-sm tabular-nums text-muted-foreground">
                        {sample.percent}%
                      </p>
                      <EvidenceTag />
                    </div>
                  </div>
                  <p className="mb-1 text-xs text-muted-foreground">{sample.band}</p>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-sage"
                      style={{ width: `${sample.percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <EvidenceLabelsFootnote className="mt-4" />
        </section>

        <section className="mt-10 space-y-3 text-sm leading-relaxed">
          <h2 className="font-heading text-xl font-semibold text-forest">#1 priority</h2>
          <p className="font-medium text-forest">
            Hiring, Onboarding and Retention (53%)
          </p>
          <p className="text-muted-foreground">
            This is Amphibian&apos;s lowest score. It suggests hiring, onboarding or keeping good
            people may depend on informal habits that get harder to manage as the team grows.
          </p>
          <p className="text-xs text-muted-foreground">
            On a real result, the two lowest-scoring areas appear under &quot;Areas worth
            exploring.&quot; Here we highlight the lowest one as the #1 priority.
          </p>
        </section>

        <section className="mt-10">
          <h2 className="font-heading text-xl font-semibold text-forest">One first step</h2>
          <Card className="mt-4">
            <CardContent className="flex gap-3 pt-2 text-sm leading-relaxed">
              <Check className="mt-0.5 size-5 shrink-0 text-sage" aria-hidden />
              <div className="space-y-3">
                <p>
                  List the roles that are hardest to fill or lose people fastest, and note roughly how
                  many people left those roles in the last 12 months. Even an approximate list gives
                  you a clear place to start.
                </p>
                <p className="text-muted-foreground">
                  <span className="font-medium text-foreground">Done when: </span>
                  You have a short written list of those roles with turnover notes.
                </p>
              </div>
            </CardContent>
          </Card>
        </section>

        <section className="mt-10 space-y-4">
          <h2 className="font-heading text-xl font-semibold text-forest">See your own results</h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            The assessment is complimentary and takes about 10 minutes. You&apos;ll see your overall
            score, your results in six key areas, and recommended next steps, on screen and by email.
          </p>
          <Link
            href="/assessment"
            className={cn(buttonVariants(), "inline-flex h-11 px-5 font-semibold")}
          >
            Take the complimentary assessment
          </Link>
          <p className="text-xs leading-relaxed text-muted-foreground">
            This website and assessment provide general educational information. They are not legal
            advice, a compliance certification, or a substitute for review by qualified legal counsel.
          </p>
        </section>
      </div>
    </div>
  );
}