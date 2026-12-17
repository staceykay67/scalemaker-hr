"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { AssessmentCompany } from "@/lib/multi-company-data";
import {
  emptyMultiCompanyIntakePack,
  type MultiCompanyIntakePack,
  type PerCompanyIntakeBlock,
} from "@/lib/multi-company-intake";

function SameAsButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Button type="button" variant="outline" size="sm" className="h-9" onClick={onClick}>
      Same as {label}
    </Button>
  );
}

export function MultiCompanyConsultIntake({
  companies,
  mainCompanyIndex,
  value,
  onChange,
  fieldErrors,
}: {
  companies: AssessmentCompany[];
  mainCompanyIndex: number;
  value: MultiCompanyIntakePack;
  onChange: (next: MultiCompanyIntakePack) => void;
  fieldErrors: Record<string, string>;
}) {
  const main = companies.find((c) => c.companyIndex === mainCompanyIndex) ?? companies[0];
  const refName = main?.name || "Company A";

  const setPack = (patch: Partial<MultiCompanyIntakePack>) => onChange({ ...value, ...patch });

  const setCompany = (companyIndex: number, patch: Partial<PerCompanyIntakeBlock>) => {
    const key = String(companyIndex);
    const current = value.perCompany[key] ?? emptyMultiCompanyIntakePack(companies).perCompany[key];
    setPack({
      perCompany: {
        ...value.perCompany,
        [key]: { ...current, ...patch },
      },
    });
  };

  const copyFrom = (targetIndex: number, sourceIndex: number) => {
    const source = value.perCompany[String(sourceIndex)];
    if (!source) return;
    setCompany(targetIndex, {
      ...source,
      sameAsCompanyIndex: sourceIndex,
      legalName: companies.find((c) => c.companyIndex === targetIndex)?.name ?? source.legalName,
    });
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Shared across your companies</h2>
        <div className="space-y-2" data-intake-field="leadershipTeam">
          <p className="text-sm font-medium">Leadership team and who makes people decisions</p>
          <Textarea
            value={value.leadershipTeam}
            onChange={(e) => setPack({ leadershipTeam: e.target.value })}
            aria-invalid={fieldErrors.leadershipTeam ? true : undefined}
          />
          {fieldErrors.leadershipTeam ? (
            <p className="text-xs text-destructive">{fieldErrors.leadershipTeam}</p>
          ) : null}
        </div>
        <div className="space-y-2" data-intake-field="whoOwnsHrToday">
          <p className="text-sm font-medium">Who owns HR today?</p>
          <Input
            className="h-11"
            value={value.whoOwnsHrToday}
            onChange={(e) => setPack({ whoOwnsHrToday: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">Payroll and HR tools shared across companies</p>
          <Textarea
            value={value.sharedTools}
            onChange={(e) => setPack({ sharedTools: e.target.value })}
          />
        </div>
        <div className="space-y-2" data-intake-field="callAvailability">
          <p className="text-sm font-medium">Your availability for the walkthrough call</p>
          <Input
            className="h-11"
            value={value.callAvailability}
            onChange={(e) => setPack({ callAvailability: e.target.value })}
          />
        </div>
        <div className="space-y-2">
          <p className="text-sm font-medium">
            How many employees work for more than one of these companies?
          </p>
          <Input
            className="h-11"
            value={value.sharedEmployeesBetweenCompanies}
            onChange={(e) => setPack({ sharedEmployeesBetweenCompanies: e.target.value })}
          />
        </div>
        <div className="space-y-2" data-intake-field="ninetyDayWin">
          <p className="text-sm font-medium">What would a 90-day win look like?</p>
          <Textarea
            value={value.ninetyDayWin}
            onChange={(e) => setPack({ ninetyDayWin: e.target.value })}
          />
        </div>
      </section>

      <section className="space-y-4" data-intake-field="hrPeople">
        <h2 className="text-lg font-semibold">Weekly HR hours (by person)</h2>
        <p className="text-sm text-muted-foreground">
          Tell us how many hours each person spends on HR and which companies they support.
        </p>
        {value.hrPeople.map((person, index) => (
          <div key={index} className="space-y-2 rounded-lg border p-4">
            <Input
              className="h-11"
              placeholder="Name or role"
              value={person.name}
              onChange={(e) => {
                const hrPeople = [...value.hrPeople];
                hrPeople[index] = { ...person, name: e.target.value };
                setPack({ hrPeople });
              }}
            />
            <Input
              className="h-11"
              placeholder="Hours per week"
              inputMode="decimal"
              value={person.hoursPerWeek}
              onChange={(e) => {
                const hrPeople = [...value.hrPeople];
                hrPeople[index] = { ...person, hoursPerWeek: e.target.value };
                setPack({ hrPeople });
              }}
            />
            <p className="text-xs font-medium text-muted-foreground">Which companies?</p>
            <div className="flex flex-wrap gap-3">
              {companies.map((company) => {
                const checked = person.companyIndexes.includes(company.companyIndex);
                return (
                  <label key={company.companyIndex} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const nextIndexes = checked
                          ? person.companyIndexes.filter((i) => i !== company.companyIndex)
                          : [...person.companyIndexes, company.companyIndex];
                        const hrPeople = [...value.hrPeople];
                        hrPeople[index] = { ...person, companyIndexes: nextIndexes };
                        setPack({ hrPeople });
                      }}
                    />
                    {company.name}
                  </label>
                );
              })}
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setPack({
              hrPeople: [
                ...value.hrPeople,
                { name: "", hoursPerWeek: "", companyIndexes: companies.map((c) => c.companyIndex) },
              ],
            })
          }
        >
          Add another person
        </Button>
        {fieldErrors.hrPeople ? (
          <p className="text-xs text-destructive">{fieldErrors.hrPeople}</p>
        ) : null}
      </section>

      {companies.map((company) => {
        const key = String(company.companyIndex);
        const block = value.perCompany[key];
        if (!block) return null;
        const showSameAs =
          company.companyIndex !== main.companyIndex ? (
            <SameAsButton label={refName} onClick={() => copyFrom(company.companyIndex, main.companyIndex)} />
          ) : null;
        return (
          <section key={key} className="space-y-4 rounded-lg border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold">{company.name}</h2>
              {showSameAs}
            </div>
            <Input
              className="h-11"
              value={block.industry}
              placeholder="Industry"
              onChange={(e) => setCompany(company.companyIndex, { industry: e.target.value })}
            />
            <Textarea
              value={block.statesLocations}
              placeholder="States and locations"
              onChange={(e) => setCompany(company.companyIndex, { statesLocations: e.target.value })}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["headcountFullTime", "Full-time"],
                  ["headcountPartTime", "Part-time"],
                  ["headcountSeasonal", "Seasonal"],
                  ["headcountContractors", "Contractors"],
                ] as const
              ).map(([field, label]) => (
                <div key={field}>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <Input
                    className="h-11"
                    inputMode="numeric"
                    value={block[field]}
                    onChange={(e) => setCompany(company.companyIndex, { [field]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <Textarea
              value={block.tools}
              placeholder="Payroll and HR tools for this company (if different)"
              onChange={(e) => setCompany(company.companyIndex, { tools: e.target.value })}
            />
            <Input
              className="h-11"
              inputMode="numeric"
              value={block.turnoverLeavers}
              placeholder="12-month leavers (whole number)"
              onChange={(e) => setCompany(company.companyIndex, { turnoverLeavers: e.target.value })}
            />
            <Textarea
              value={block.hiringPlans}
              placeholder="12-month hiring plans"
              onChange={(e) => setCompany(company.companyIndex, { hiringPlans: e.target.value })}
            />
            <Textarea
              value={block.openRoles}
              placeholder="Open or hard-to-fill roles"
              onChange={(e) => setCompany(company.companyIndex, { openRoles: e.target.value })}
            />
          </section>
        );
      })}
    </div>
  );
}