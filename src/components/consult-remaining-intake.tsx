"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  RemainingIntakeFields,
  focusFirstIntakeFieldError,
} from "@/components/consult-intake-fields";
import { REMAINING_INTAKE_FIELD_ORDER } from "@/lib/consult-intake-phases";
import { emptyIntake, type IntakeAnswers, type IntakeField } from "@/lib/consult-intake";
import { followUpPathForToken } from "@/lib/consult-resume";
import { intakeTurnoverCompaniesFromStored } from "@/lib/consult-intake";
import {
  resolveSingleCompanyTurnoverHeadcount,
  type TurnoverValidationCompanies,
} from "@/lib/turnover-intake";
import { mappedToolsSummary } from "@/lib/systems-score";
import { readSystemsAnswers } from "@/lib/systems-data";
import type { StoredMultiCompany } from "@/lib/results-record";

export function ConsultRemainingIntake({
  assessmentId,
  resumeToken,
  initialValues,
  toolsFromAssessment,
  onSent,
  showFinishLaterLink = true,
}: {
  assessmentId: string;
  resumeToken?: string | null;
  initialValues?: IntakeAnswers;
  toolsFromAssessment?: boolean;
  onSent?: () => void;
  showFinishLaterLink?: boolean;
}) {
  const [values, setValues] = useState<IntakeAnswers>(() => ({
    ...emptyIntake(),
    ...initialValues,
  }));
  const [fields, setFields] = useState<Partial<Record<IntakeField, string>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const [toolsSummary, setToolsSummary] = useState<string | null>(
    toolsFromAssessment ? "Loading tools from your assessment…" : null
  );
  const [multiCompanyCompanies, setMultiCompanyCompanies] =
    useState<TurnoverValidationCompanies | null>(null);
  const [turnoverHeadcountContext, setTurnoverHeadcountContext] = useState<{
    profile?: Record<string, string> | null;
    resultsCompanies?: TurnoverValidationCompanies | null;
  } | null>(null);

  const singleCompanyHeadcount = useMemo(
    () => resolveSingleCompanyTurnoverHeadcount(values, turnoverHeadcountContext ?? undefined),
    [values, turnoverHeadcountContext]
  );

  useEffect(() => {
    if (!assessmentId) return;
    let cancelled = false;
    void fetch(`/api/results-record?submission=${encodeURIComponent(assessmentId)}`)
      .then(async (response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (cancelled) return;
        const record = body?.record;
        if (toolsFromAssessment) {
          const systems = readSystemsAnswers(record?.systems);
          if (systems) setToolsSummary(mappedToolsSummary(systems));
          else setToolsSummary(null);
        }
        const multi = record?.multiCompany as StoredMultiCompany | undefined;
        setMultiCompanyCompanies(
          multi?.runsMultipleCompanies === "yes"
            ? intakeTurnoverCompaniesFromStored(multi)
            : null
        );
        setTurnoverHeadcountContext({
          profile: record?.profile ?? null,
          resultsCompanies: multi?.companies ?? null,
        });
      })
      .catch(() => {
        if (!cancelled && toolsFromAssessment) setToolsSummary(null);
      });
    return () => {
      cancelled = true;
    };
  }, [assessmentId, toolsFromAssessment]);

  function setValue<K extends IntakeField>(key: K, value: IntakeAnswers[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setFields((current) => ({ ...current, [key]: undefined }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setStatus("sending");
    setError("");
    setFields({});
    try {
      const response = await fetch("/api/consult/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          phase: "remaining",
          assessmentId,
          resumeToken: resumeToken || undefined,
          intake: values,
        }),
      });
      const body = (await response.json()) as {
        ok?: boolean;
        error?: string;
        fields?: Partial<Record<IntakeField, string>>;
      };
      if (!response.ok || !body.ok) {
        setStatus("error");
        setError(body.error || "We could not send your answers. Please try again.");
        const nextFields = body.fields ?? {};
        setFields(nextFields);
        focusFirstIntakeFieldError(nextFields, REMAINING_INTAKE_FIELD_ORDER);
        return;
      }
      setStatus("sent");
      onSent?.();
    } catch {
      setStatus("error");
      setError("We could not send your answers. Please try again.");
    }
  }

  if (status === "sent") {
    return (
      <p className="text-sm leading-relaxed text-muted-foreground">
        Thank you. We have your updated answers for the walkthrough.
      </p>
    );
  }

  const resumePath = resumeToken ? followUpPathForToken(resumeToken) : null;

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <h2 className="font-heading text-xl font-semibold text-forest">A few more questions for your call</h2>
        <p className="mt-2 text-sm text-muted-foreground">About three minutes. Everything here is optional to finish now.</p>
      </div>
      <RemainingIntakeFields
        values={values}
        fields={fields}
        setValue={setValue}
        toolsSummary={toolsSummary}
        multiCompanyCompanies={multiCompanyCompanies}
        singleCompanyHeadcount={singleCompanyHeadcount}
      />
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" className="h-11 px-5 font-semibold" disabled={status === "sending"}>
          {status === "sending" ? "Sending…" : "Send answers"}
        </Button>
        {showFinishLaterLink && resumePath ? (
          <Link href={resumePath} className="text-center text-sm font-semibold text-sage underline-offset-4 hover:underline sm:text-left">
            I&apos;ll finish this later
          </Link>
        ) : null}
      </div>
    </form>
  );
}