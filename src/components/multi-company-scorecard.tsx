"use client";

import type { MultiCompanyScorecard } from "@/lib/multi-company-assessment";
import { resultCopy } from "@/lib/scoring";
import { cn } from "@/lib/utils";

export function MultiCompanyScorecard({ scorecard }: { scorecard: MultiCompanyScorecard }) {
  const columns = [
    ...scorecard.companies.map((company) => ({
      key: `c-${company.companyIndex}`,
      label: company.name,
      sublabel: company.headcount ? `${company.headcount} employees` : undefined,
    })),
    { key: "combined", label: "Combined", sublabel: "Headcount-weighted" },
  ];

  return (
    <section className="mt-10">
      <h2 className="font-heading text-xl font-semibold text-forest">Scorecard by company</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        We mark each company&apos;s two lowest areas. When companies are 15 or more
        points apart in an area, we note how we can build on your stronger company.
      </p>

      <div className="mt-6 space-y-6">
        {scorecard.companies.map((company) => {
          const copy = company.scores.tier ? resultCopy(company.scores.tier) : null;
          return (
            <OverallScoreSummary
              key={company.companyIndex}
              title={company.name}
              percent={company.scores.displayPercent}
              band={copy?.name ?? null}
              available={company.scores.overallAvailable}
            />
          );
        })}
        <OverallScoreSummary
          title="Combined"
          percent={scorecard.combined.overallDisplayPercent}
          band={scorecard.combined.tierLabel}
          available={scorecard.combined.overallAvailable}
        />
      </div>

      <div className="-mx-4 mt-8 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2 pr-4 font-medium text-foreground">Area</th>
              {columns.map((column) => (
                <th key={column.key} className="px-2 py-2 font-medium text-foreground">
                  <span className="block">{column.label}</span>
                  {column.sublabel ? (
                    <span className="block text-xs font-normal text-muted-foreground">
                      {column.sublabel}
                    </span>
                  ) : null}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {scorecard.combined.categories.map((category) => (
              <tr key={category.id} className="border-b align-top">
                <td className="py-3 pr-4 font-medium">{category.name}</td>
                {scorecard.companies.map((company) => {
                  const area = company.scores.categories.find((item) => item.id === category.id);
                  const isLow = company.lowestAreaIds.includes(category.id);
                  return (
                    <td key={company.companyIndex} className="px-2 py-3 tabular-nums">
                      <span
                        className={cn(
                          isLow && area?.enough && "font-semibold text-forest underline decoration-sage decoration-2 underline-offset-2"
                        )}
                      >
                        {area?.enough && area.displayPercent !== null
                          ? `${area.displayPercent}%`
                          : "n/a"}
                      </span>
                      {isLow && area?.enough ? (
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          Among your lowest
                        </span>
                      ) : null}
                    </td>
                  );
                })}
                <td className="px-2 py-3 tabular-nums">
                  <span
                    className={cn(
                      scorecard.combined.lowestAreaIds.includes(category.id) &&
                        category.enough &&
                        "font-semibold text-forest"
                    )}
                  >
                    {category.enough && category.displayPercent !== null
                      ? `${category.displayPercent}%`
                      : "n/a"}
                  </span>
                  {category.bigGap && category.bigGapNote ? (
                    <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted-foreground">
                      {category.bigGapNote}
                    </p>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function OverallScoreSummary({
  title,
  percent,
  band,
  available,
}: {
  title: string;
  percent: number | null;
  band: string | null;
  available: boolean;
}) {
  if (!available || percent === null) {
    return (
      <div className="rounded-lg border bg-white px-4 py-3">
        <p className="text-sm font-medium text-forest">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">Not enough information for an overall score</p>
      </div>
    );
  }
  return (
    <div className="rounded-lg border bg-white px-4 py-3">
      <p className="text-sm font-medium text-sage">{band}</p>
      <p className="font-heading text-3xl font-bold text-forest">{percent}%</p>
      <p className="text-sm text-muted-foreground">
        {title} · Overall People &amp; Growth Readiness Score
      </p>
    </div>
  );
}