"use client";

import { Checkbox } from "@/components/ui/checkbox";
import { RISK_OPTIONS } from "@/lib/assessment-data";
import { risksForCompany, updateRisksForCompany } from "@/lib/multi-company-assessment";
import type { AssessmentRecord } from "@/lib/storage";

type Props = {
  record: AssessmentRecord;
  update: (partial: Partial<AssessmentRecord>) => void;
};

export function AssessmentMultiCompanyRisks({ record, update }: Props) {
  const companies = record.multiCompany.companies;

  function toggleRisk(companyIndex: number, id: string, exclusive?: boolean) {
    const current = risksForCompany(record, companyIndex);
    const selected = new Set(current);
    if (exclusive) {
      update(updateRisksForCompany(record, companyIndex, selected.has(id) ? [] : [id]));
      return;
    }
    selected.delete("none");
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    update(updateRisksForCompany(record, companyIndex, Array.from(selected)));
  }

  return (
    <div className="space-y-8">
      <p className="text-sm text-muted-foreground">
        Answer for each company. Employment and compliance risks attach to each
        employer, even when leadership is shared.
      </p>
      {companies.map((company) => {
        const name = company.name.trim() || `Company ${company.companyIndex + 1}`;
        return (
          <section key={company.companyIndex} className="space-y-3">
            <h2 className="font-heading text-lg font-semibold text-forest">{name}</h2>
            <p className="text-sm font-medium">
              During the past 12 months, which of the following has this company
              experienced? Select all that apply.
            </p>
            <div className="space-y-3">
              {RISK_OPTIONS.map((option) => {
                const checked = risksForCompany(record, company.companyIndex).includes(
                  option.id
                );
                return (
                  <label
                    key={option.id}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border bg-white p-3"
                  >
                    <Checkbox
                      checked={checked}
                      onCheckedChange={() =>
                        toggleRisk(company.companyIndex, option.id, option.exclusive)
                      }
                      className="mt-0.5"
                    />
                    <span className="text-sm leading-relaxed">{option.label}</span>
                  </label>
                );
              })}
            </div>
          </section>
        );
      })}
      <p className="text-sm text-muted-foreground">
        Please do not submit employee names, medical information or confidential
        details through this assessment.
      </p>
    </div>
  );
}