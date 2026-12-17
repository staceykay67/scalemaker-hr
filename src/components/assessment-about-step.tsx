"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PROFILE_QUESTIONS } from "@/lib/assessment-data";
import {
  COMPANY_LOCATION_OPTIONS,
  emptyCompany,
  GROUP_PROFILE_QUESTION_IDS,
  INDUSTRY_OPTIONS,
  MAX_COMPANIES_IN_ASSESSMENT,
  MULTI_COMPANY_OPENING,
  SHARING_QUESTIONS,
  type AssessmentCompany,
  type MultiCompanySharing,
  type TriStateAnswer,
} from "@/lib/multi-company-data";
import { multiCompanyEnabledOnClient } from "@/lib/multi-company-client";
import type { AboutPhase, AssessmentRecord } from "@/lib/storage";
import { cn } from "@/lib/utils";

type Props = {
  record: AssessmentRecord;
  update: (partial: Partial<AssessmentRecord>) => void;
};

const TRI_OPTIONS: { value: TriStateAnswer; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "some", label: "Some" },
];

export function useAboutFlowEnabled() {
  return multiCompanyEnabledOnClient();
}

export function initialAboutPhase(): AboutPhase {
  return multiCompanyEnabledOnClient() ? "opening" : "profile";
}

export function validateAboutStep(record: AssessmentRecord): string | null {
  const enabled = multiCompanyEnabledOnClient();
  const phase = enabled ? record.aboutPhase : "profile";
  const multi = record.multiCompany;

  if (!enabled || phase === "profile") {
    for (const question of PROFILE_QUESTIONS) {
      if (!record.profile[question.id]?.trim()) {
        return "Please answer each question about your business.";
      }
    }
    return null;
  }

  if (phase === "opening") {
    if (!multi.runsMultipleCompanies) {
      return "Please answer whether your leadership team runs more than one company.";
    }
    return null;
  }

  if (phase === "letsTalk") {
    return "Please use the contact link below. We do not score assessments for five or more companies here.";
  }

  if (phase === "companies") {
    for (const company of multi.companies) {
      if (!company.name.trim()) return "Please enter a name for each company.";
      if (!company.industry.trim()) return "Please choose an industry for each company.";
      if (!company.fullTime.trim() && !company.partTime.trim()) {
        return "Please enter full-time or part-time employees for each company.";
      }
      if (!company.states.trim()) return "Please enter the states for each company.";
      if (!company.locations.trim()) return "Please enter the number of locations for each company.";
    }
    return null;
  }

  if (phase === "sharing") {
    if (!multi.sharing.sharedDecisions) return "Please answer how hiring and pay decisions are shared.";
    if (!multi.sharing.sharedHr) return "Please answer whether HR is shared.";
    if (
      multi.sharing.sharedDecisions === "some" &&
      multi.sharing.sharedDecisionsCompanyIndexes.length === 0
    ) {
      return "Please choose which companies share hiring and pay decisions.";
    }
    if (multi.sharing.sharedHr === "some" && multi.sharing.sharedHrCompanyIndexes.length === 0) {
      return "Please choose which companies share HR.";
    }
    for (const company of multi.companies) {
      const key = String(company.companyIndex);
      if (!multi.sharing.handbookByCompany[key]) {
        return `Please answer whether ${company.name || "each company"} uses the same handbook.`;
      }
      if (!multi.sharing.payrollByCompany[key]) {
        return `Please answer whether ${company.name || "each company"} uses the same payroll system.`;
      }
    }
    return null;
  }

  if (phase === "groupProfile") {
    for (const id of GROUP_PROFILE_QUESTION_IDS) {
      const question = PROFILE_QUESTIONS.find((item) => item.id === id);
      if (question && !record.profile[id]?.trim()) {
        return "Please answer each question about your leadership team.";
      }
    }
    return null;
  }

  return null;
}

export function advanceAboutPhase(record: AssessmentRecord): AboutPhase | "done" {
  const enabled = multiCompanyEnabledOnClient();
  if (!enabled) return "done";
  const multi = record.multiCompany;

  if (record.aboutPhase === "opening") {
    if (multi.runsMultipleCompanies === "no") return "profile";
    if (multi.runsMultipleCompanies === "yes") return "companies";
    return "opening";
  }
  if (record.aboutPhase === "profile") return "done";
  if (record.aboutPhase === "companies") {
    return multi.tooManyCompanies ? "letsTalk" : "sharing";
  }
  if (record.aboutPhase === "sharing") return "groupProfile";
  if (record.aboutPhase === "groupProfile") return "done";
  return record.aboutPhase;
}

export function retreatAboutPhase(record: AssessmentRecord): AboutPhase {
  const enabled = multiCompanyEnabledOnClient();
  if (!enabled) return "profile";
  const phase = record.aboutPhase;
  if (phase === "profile") return "opening";
  if (phase === "companies") return "opening";
  if (phase === "sharing") return "companies";
  if (phase === "groupProfile") return "sharing";
  if (phase === "letsTalk") return "companies";
  return "opening";
}

export function AssessmentAboutStep({ record, update }: Props) {
  const enabled = multiCompanyEnabledOnClient();
  const phase = enabled ? record.aboutPhase : "profile";
  const multi = record.multiCompany;

  if (!enabled) {
    return <SingleCompanyProfile record={record} update={update} />;
  }

  if (phase === "opening") {
    return (
      <div className="space-y-6">
        <IntroCopy />
        <Field label={MULTI_COMPANY_OPENING.label} helper={MULTI_COMPANY_OPENING.help}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {([
              { value: "no", label: "No" },
              { value: "yes", label: "Yes" },
            ] as const).map((option) => {
              const selected = multi.runsMultipleCompanies === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    update({
                      multiCompany: {
                        ...multi,
                        runsMultipleCompanies: option.value,
                        companies:
                          option.value === "yes" && multi.companies.length === 0
                            ? [emptyCompany(0)]
                            : multi.companies,
                      },
                    })
                  }
                  className={cn(
                    "rounded-lg border px-3 py-3 text-left text-sm transition",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-white hover:border-sage"
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </Field>
      </div>
    );
  }

  if (phase === "letsTalk") {
    return (
      <div className="space-y-6">
        <IntroCopy />
        <Card>
          <CardHeader>
            <CardTitle>Let&apos;s talk</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              When a leadership team runs five or more companies, we set up a short scoping call
              instead of a scored assessment here. We&apos;ll learn how your companies share (or
              separate) people practices and recommend next steps.
            </p>
            <Link
              href="/contact"
              className="inline-flex h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/80"
            >
              Contact us to schedule a scoping call
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (phase === "companies") {
    return (
      <div className="space-y-6">
        <IntroCopy />
        <p className="text-muted-foreground">
          Tell us about each company (up to {MAX_COMPANIES_IN_ASSESSMENT}). We use this to route your
          plan, not to score legal structure.
        </p>
        {multi.companies.map((company, index) => (
          <CompanyCard
            key={company.companyIndex}
            company={company}
            reference={multi.companies[0]}
            showShortcuts={index > 0}
            onChange={(next) => {
              const companies = multi.companies.map((item) =>
                item.companyIndex === company.companyIndex ? next : item
              );
              update({ multiCompany: { ...multi, companies } });
            }}
          />
        ))}
        <div className="flex flex-wrap gap-3">
          {multi.companies.length < MAX_COMPANIES_IN_ASSESSMENT ? (
            <Button
              type="button"
              variant="outline"
              className="h-11"
              onClick={() => {
                const nextIndex =
                  Math.max(...multi.companies.map((c) => c.companyIndex), -1) + 1;
                update({
                  multiCompany: {
                    ...multi,
                    tooManyCompanies: false,
                    companies: [...multi.companies, emptyCompany(nextIndex)],
                  },
                });
              }}
            >
              Add another company
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() =>
              update({
                multiCompany: { ...multi, tooManyCompanies: true, companies: multi.companies },
                aboutPhase: "letsTalk",
              })
            }
          >
            We have five or more companies
          </Button>
        </div>
      </div>
    );
  }

  if (phase === "sharing") {
    return (
      <div className="space-y-8">
        <IntroCopy />
        <TriStateField
          label={SHARING_QUESTIONS.sharedDecisions.label}
          value={multi.sharing.sharedDecisions}
          companies={multi.companies}
          selectedIndexes={multi.sharing.sharedDecisionsCompanyIndexes}
          onChange={(sharing) => update({ multiCompany: { ...multi, sharing } })}
          field="sharedDecisions"
          sharing={multi.sharing}
        />
        <TriStateField
          label={SHARING_QUESTIONS.sharedHr.label}
          value={multi.sharing.sharedHr}
          companies={multi.companies}
          selectedIndexes={multi.sharing.sharedHrCompanyIndexes}
          onChange={(sharing) => update({ multiCompany: { ...multi, sharing } })}
          field="sharedHr"
          sharing={multi.sharing}
        />
        {multi.companies.map((company) => (
          <div key={company.companyIndex} className="space-y-4 rounded-lg border bg-white p-4">
            <p className="font-medium text-forest">{company.name || `Company ${company.companyIndex + 1}`}</p>
            <YesNoRow
              label={SHARING_QUESTIONS.handbook.label}
              value={multi.sharing.handbookByCompany[String(company.companyIndex)] ?? ""}
              onChange={(value) =>
                update({
                  multiCompany: {
                    ...multi,
                    sharing: {
                      ...multi.sharing,
                      handbookByCompany: {
                        ...multi.sharing.handbookByCompany,
                        [String(company.companyIndex)]: value,
                      },
                    },
                  },
                })
              }
              sameAsLabel={
                company.companyIndex > 0
                  ? multi.sharing.handbookByCompany[String(multi.companies[0].companyIndex)]
                  : undefined
              }
              onSameAs={() => {
                const ref = multi.sharing.handbookByCompany[String(multi.companies[0].companyIndex)];
                if (!ref) return;
                update({
                  multiCompany: {
                    ...multi,
                    sharing: {
                      ...multi.sharing,
                      handbookByCompany: {
                        ...multi.sharing.handbookByCompany,
                        [String(company.companyIndex)]: ref,
                      },
                    },
                  },
                });
              }}
              referenceName={multi.companies[0]?.name}
            />
            <YesNoRow
              label={SHARING_QUESTIONS.payroll.label}
              value={multi.sharing.payrollByCompany[String(company.companyIndex)] ?? ""}
              onChange={(value) =>
                update({
                  multiCompany: {
                    ...multi,
                    sharing: {
                      ...multi.sharing,
                      payrollByCompany: {
                        ...multi.sharing.payrollByCompany,
                        [String(company.companyIndex)]: value,
                      },
                    },
                  },
                })
              }
              sameAsLabel={
                company.companyIndex > 0
                  ? multi.sharing.payrollByCompany[String(multi.companies[0].companyIndex)]
                  : undefined
              }
              onSameAs={() => {
                const ref = multi.sharing.payrollByCompany[String(multi.companies[0].companyIndex)];
                if (!ref) return;
                update({
                  multiCompany: {
                    ...multi,
                    sharing: {
                      ...multi.sharing,
                      payrollByCompany: {
                        ...multi.sharing.payrollByCompany,
                        [String(company.companyIndex)]: ref,
                      },
                    },
                  },
                });
              }}
              referenceName={multi.companies[0]?.name}
            />
            <Field
              label={`${SHARING_QUESTIONS.ownership.label} (optional)`}
              helper={SHARING_QUESTIONS.ownership.help}
            >
              <Textarea
                value={multi.sharing.ownershipByCompany[String(company.companyIndex)] ?? ""}
                onChange={(event) =>
                  update({
                    multiCompany: {
                      ...multi,
                      sharing: {
                        ...multi.sharing,
                        ownershipByCompany: {
                          ...multi.sharing.ownershipByCompany,
                          [String(company.companyIndex)]: event.target.value,
                        },
                      },
                    },
                  })
                }
              />
            </Field>
          </div>
        ))}
      </div>
    );
  }

  if (phase === "groupProfile") {
    return (
      <div className="space-y-6">
        <IntroCopy />
        <p className="text-muted-foreground">
          A few questions about your leadership team as a whole. Per-company headcount is already
          captured above.
        </p>
        {PROFILE_QUESTIONS.filter((question) =>
          GROUP_PROFILE_QUESTION_IDS.includes(
            question.id as (typeof GROUP_PROFILE_QUESTION_IDS)[number]
          )
        ).map((question) => (
          <ProfileField key={question.id} question={question} record={record} update={update} />
        ))}
      </div>
    );
  }

  return <SingleCompanyProfile record={record} update={update} />;
}

function IntroCopy() {
  return (
  <>
      <p className="text-muted-foreground">
        Complimentary, about 10 minutes. 18 statements across six areas. Instant scored results,
        yours to keep.
      </p>
      <p className="text-sm">
        <Link
          href="/sample-report"
          className="font-medium text-forest underline-offset-4 hover:underline"
        >
          See a sample report
        </Link>
      </p>
      <p className="text-muted-foreground">
        Developed by Stacey Kay, MHR, SPHR, SHRM-SCP, from more than two decades of leading HR in
        multi-site healthcare organizations.*
      </p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        *SHRM-SCP® is a registered certification mark of the Society for Human Resource Management.
        SPHR® is a registered mark of the Human Resource Certification Institute (HRCI). Stacey Kay
        holds these certifications personally; Scalemaker HR does not hold them and is not
        affiliated with, sponsored by or endorsed by SHRM or HRCI.
      </p>
  </>
  );
}

function SingleCompanyProfile({
  record,
  update,
}: {
  record: AssessmentRecord;
  update: (partial: Partial<AssessmentRecord>) => void;
}) {
  return (
    <div className="space-y-6">
      <IntroCopy />
      <p className="text-muted-foreground">
        These questions help us place your results in the context of your business.
      </p>
      {PROFILE_QUESTIONS.map((question) => (
        <ProfileField key={question.id} question={question} record={record} update={update} />
      ))}
    </div>
  );
}

function ProfileField({
  question,
  record,
  update,
}: {
  question: (typeof PROFILE_QUESTIONS)[number];
  record: AssessmentRecord;
  update: (partial: Partial<AssessmentRecord>) => void;
}) {
  return (
    <Field label={question.label}>
      {question.type === "text" ? (
        <Input
          className="h-11"
          value={record.profile[question.id] ?? ""}
          onChange={(event) =>
            update({
              profile: { ...record.profile, [question.id]: event.target.value },
            })
          }
        />
      ) : (
        <select
          className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm"
          value={record.profile[question.id] ?? ""}
          onChange={(event) =>
            update({
              profile: { ...record.profile, [question.id]: event.target.value },
            })
          }
        >
          <option value="">Select an option</option>
          {question.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function CompanyCard({
  company,
  reference,
  showShortcuts,
  onChange,
}: {
  company: AssessmentCompany;
  reference: AssessmentCompany;
  showShortcuts: boolean;
  onChange: (company: AssessmentCompany) => void;
}) {
  const refLabel = reference.name.trim() || "Company A";
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {company.name.trim() || `Company ${company.companyIndex + 1}`}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field label="Company name">
          <Input
            className="h-11"
            value={company.name}
            onChange={(event) => onChange({ ...company, name: event.target.value })}
          />
        </Field>
        <Field label="Industry">
          <select
            className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm"
            value={company.industry}
            onChange={(event) => onChange({ ...company, industry: event.target.value })}
          >
            <option value="">Select an industry</option>
            {INDUSTRY_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full-time employees">
            <Input
              inputMode="numeric"
              className="h-11"
              value={company.fullTime}
              onChange={(event) => onChange({ ...company, fullTime: event.target.value })}
            />
          </Field>
          <Field label="Part-time employees">
            <Input
              inputMode="numeric"
              className="h-11"
              value={company.partTime}
              onChange={(event) => onChange({ ...company, partTime: event.target.value })}
            />
          </Field>
        </div>
        <Field label="States">
          <Input
            className="h-11"
            value={company.states}
            onChange={(event) => onChange({ ...company, states: event.target.value })}
          />
        </Field>
        <Field label="Number of locations">
          <select
            className="h-11 w-full rounded-lg border border-input bg-white px-3 text-sm"
            value={company.locations}
            onChange={(event) => onChange({ ...company, locations: event.target.value })}
          >
            <option value="">Select</option>
            {COMPANY_LOCATION_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </Field>
        {showShortcuts ? (
          <CompanyShortcuts
            reference={reference}
            refLabel={refLabel}
            company={company}
            onChange={onChange}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

function CompanyShortcuts({
  reference,
  refLabel,
  company,
  onChange,
}: {
  reference: AssessmentCompany;
  refLabel: string;
  company: AssessmentCompany;
  onChange: (company: AssessmentCompany) => void;
}) {
  const shortcuts = [
    {
      label: `Same industry as ${refLabel}`,
      apply: () => onChange({ ...company, industry: reference.industry }),
      disabled: !reference.industry,
    },
    {
      label: `Same states as ${refLabel}`,
      apply: () => onChange({ ...company, states: reference.states }),
      disabled: !reference.states,
    },
    {
      label: `Same locations as ${refLabel}`,
      apply: () => onChange({ ...company, locations: reference.locations }),
      disabled: !reference.locations,
    },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {shortcuts.map((item) => (
        <Button
          key={item.label}
          type="button"
          variant="outline"
          size="sm"
          disabled={item.disabled}
          onClick={item.apply}
        >
          {item.label}
        </Button>
      ))}
    </div>
  );
}

function TriStateField({
  label,
  value,
  companies,
  selectedIndexes,
  onChange,
  field,
  sharing,
}: {
  label: string;
  value: TriStateAnswer | "";
  companies: AssessmentCompany[];
  selectedIndexes: number[];
  onChange: (sharing: MultiCompanySharing) => void;
  field: "sharedDecisions" | "sharedHr";
  sharing: MultiCompanySharing;
}) {
  const indexKey =
    field === "sharedDecisions" ? "sharedDecisionsCompanyIndexes" : "sharedHrCompanyIndexes";
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium leading-snug">{label}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {TRI_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() =>
              onChange({
                ...sharing,
                [field]: option.value,
                ...(option.value !== "some" ? { [indexKey]: [] } : {}),
              } as MultiCompanySharing)
            }
            className={cn(
              "rounded-lg border px-3 py-3 text-left text-sm transition",
              value === option.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-white hover:border-sage"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
      {value === "some" ? (
        <div className="space-y-2 rounded-lg border bg-white p-3">
          <p className="text-sm text-muted-foreground">Which companies?</p>
          {companies.map((company) => {
            const checked = selectedIndexes.includes(company.companyIndex);
            return (
              <label key={company.companyIndex} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => {
                    const next = new Set(selectedIndexes);
                    if (checked) next.delete(company.companyIndex);
                    else next.add(company.companyIndex);
                    onChange({ ...sharing, [indexKey]: Array.from(next) } as MultiCompanySharing);
                  }}
                />
                {company.name || `Company ${company.companyIndex + 1}`}
              </label>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function YesNoRow({
  label,
  value,
  onChange,
  sameAsLabel,
  onSameAs,
  referenceName,
}: {
  label: string;
  value: "" | "yes" | "no";
  onChange: (value: "yes" | "no") => void;
  sameAsLabel?: "" | "yes" | "no";
  onSameAs?: () => void;
  referenceName?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex flex-wrap gap-2">
        {(["yes", "no"] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={cn(
              "rounded-lg border px-3 py-2 text-sm capitalize",
              value === option
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-white"
            )}
          >
            {option === "yes" ? "Yes" : "No"}
          </button>
        ))}
        {sameAsLabel && onSameAs && referenceName?.trim() ? (
          <Button type="button" variant="outline" size="sm" onClick={onSameAs} disabled={!sameAsLabel}>
            Same as {referenceName}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function Field({
  label,
  helper,
  children,
}: {
  label: string;
  helper?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-sm leading-snug">{label}</Label>
      {children}
      {helper ? <p className="text-xs text-muted-foreground">{helper}</p> : null}
    </div>
  );
}