"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  LIKERT_OPTIONS,
  QUESTION_HELPERS,
  type LikertValue,
} from "@/lib/assessment-data";
import {
  copyAreaFromReferenceCompany,
  copyStatementFromCompany,
  likertForCompany,
  updateLikertForCompany,
} from "@/lib/multi-company-assessment";
import type { AssessmentCompany } from "@/lib/multi-company-data";
import type { AssessmentRecord } from "@/lib/storage";
import { cn } from "@/lib/utils";

type Question = {
  id: string;
  text: string;
};

type CategoryGroup = {
  id: string;
  name: string;
  questions: Question[];
};

type Props = {
  record: AssessmentRecord;
  update: (partial: Partial<AssessmentRecord>) => void;
  groupedQuestions: CategoryGroup[];
};

function referenceCompany(companies: AssessmentCompany[]): AssessmentCompany {
  return companies[0]!;
}

export function AssessmentMultiCompanyStatements({
  record,
  update,
  groupedQuestions,
}: Props) {
  const companies = record.multiCompany.companies;
  const ref = referenceCompany(companies);
  const refLabel = ref.name.trim() || "Company A";

  return (
    <div className="space-y-8">
      {groupedQuestions.map((category) => (
        <section key={category.id} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-heading text-lg font-semibold text-forest">
              {category.name}
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 self-start"
              onClick={() =>
                update({
                  likertByCompany: copyAreaFromReferenceCompany(
                    record,
                    ref.companyIndex,
                    category.questions.map((question) => question.id)
                  ).likertByCompany,
                })
              }
            >
              Same for all in this area
            </Button>
          </div>
          {category.questions.map((question) => (
            <Card key={question.id}>
              <CardContent className="pt-4">
                <p className="font-medium leading-relaxed">{question.text}</p>
                {QUESTION_HELPERS[question.id] ? (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {QUESTION_HELPERS[question.id]}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:gap-4">
                  {companies.map((company) => {
                    const name =
                      company.name.trim() || `Company ${company.companyIndex + 1}`;
                    const selected = likertForCompany(record, company.companyIndex)[
                      question.id
                    ];
                    const showSameAs =
                      company.companyIndex !== ref.companyIndex;
                    return (
                      <div
                        key={company.companyIndex}
                        className="rounded-lg border border-border/80 bg-secondary/20 p-3"
                      >
                        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-sm font-semibold text-forest">{name}</p>
                          {showSameAs ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-xs text-sage"
                              onClick={() => {
                                const patch = copyStatementFromCompany(
                                  record,
                                  ref.companyIndex,
                                  company.companyIndex,
                                  question.id
                                );
                                if (patch) update(patch);
                              }}
                            >
                              Same as {refLabel}
                            </Button>
                          ) : null}
                        </div>
                        <div className="grid grid-cols-1 gap-2">
                          {LIKERT_OPTIONS.map((option) => {
                            const isSelected = selected === option.value;
                            return (
                              <button
                                key={option.value}
                                type="button"
                                onClick={() =>
                                  update(
                                    updateLikertForCompany(
                                      record,
                                      company.companyIndex,
                                      question.id,
                                      option.value as LikertValue
                                    )
                                  )
                                }
                                className={cn(
                                  "rounded-lg border px-3 py-2.5 text-left text-sm transition",
                                  isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-white hover:border-sage"
                                )}
                              >
                                {option.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          ))}
        </section>
      ))}
    </div>
  );
}