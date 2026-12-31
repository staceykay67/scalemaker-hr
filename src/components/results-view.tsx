"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { AssessmentRateLimitNotice } from "@/components/assessment-rate-limit-notice";
import { HrisResultsBlock } from "@/components/hris-results-block";
import { SystemsMap } from "@/components/systems-map";
import { SystemsScoreCard } from "@/components/systems-score-card";
import { SubmitConsent } from "@/components/submit-consent";
import { PlanAreaOffer } from "@/components/plan-area-offer";
import { MultiCompanyPlanAreaOffer } from "@/components/multi-company-plan-area-offer";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  OTHER_OUTCOME,
  OUTCOME_OPTIONS,
  TIMELINE_OPTIONS,
} from "@/lib/assessment-data";
import {
  alreadySentPriorities,
  hasPriorities,
  postResultsPriorities,
  prioritiesFingerprint,
  systemsFingerprint,
} from "@/lib/assessment-lead";
import { complianceCategoryIds, PLAN_MAX_NOTICE } from "@/lib/plan-pricing";
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL } from "@/lib/site-contact";
import { formatWhatMatters } from "@/lib/form-payloads";
import { ConsultantHostBanner } from "@/components/consultant-host-banner";
import { AutoEmailResults } from "@/components/auto-email-results";
import { EvidenceLabelsFootnote, EvidenceTag } from "@/components/evidence-tag";
import { shouldShowSelfReportedLabel } from "@/lib/evidence-labels";
import {
  INSUFFICIENT_OVERALL_MESSAGE,
  RESULTS_CAVEAT,
  limitedInformationNote,
  resultCopy,
  scoreAssessment,
} from "@/lib/scoring";
import { emptySystemsAnswers, systemsIntro } from "@/lib/systems-data";
import type { SystemsContext } from "@/lib/systems-score";
import {
  clearProgress,
  clearResults,
  emptyRecord,
  loadResults,
  saveResults,
  type AssessmentRecord,
} from "@/lib/storage";
import { MultiCompanyScorecard } from "@/components/multi-company-scorecard";
import {
  allRisksUnion,
  isActiveMultiCompanyAssessment,
  risksForCompany,
  scoreMultiCompanyAssessment,
} from "@/lib/multi-company-assessment";
import { routingForRecord, seedMultiCompanyAreaSelection } from "@/lib/multi-company-plan";
import { ensureGroupId } from "@/lib/multi-company-submit";
import { UPDATE_YOUR_ANSWERS_LABEL } from "@/lib/assessment-resume-copy";
import { cn } from "@/lib/utils";

export function ResultsView({
  rateLimited = false,
  systemsMapEnabled = false,
  submissionId = "",
  hostMode = false,
}: {
  rateLimited?: boolean;
  systemsMapEnabled?: boolean;
  submissionId?: string;
  hostMode?: boolean;
}) {
  const [record, setRecord] = useState<AssessmentRecord | null>(null);
  const [ready, setReady] = useState(false);
  const [priorityStatus, setPriorityStatus] = useState<
    "idle" | "sending" | "sent" | "error" | "limited"
  >(rateLimited ? "limited" : "idle");
  const [priorityError, setPriorityError] = useState("");
  const [leadLimited, setLeadLimited] = useState(rateLimited);
  const [systemsStatus, setSystemsStatus] = useState<"idle" | "sending" | "error" | "limited">(
    "idle"
  );
  const [systemsError, setSystemsError] = useState("");
  const sendingFingerprint = useRef<string | null>(null);
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [sharedAreas, setSharedAreas] = useState<string[]>([]);
  const [companyAreas, setCompanyAreas] = useState<Record<string, string[]>>({});
  const [areaNotice, setAreaNotice] = useState("");
  const [companyAreaNotices, setCompanyAreaNotices] = useState<Record<string, string>>({});
  const seededAreas = useRef(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      let loaded = loadResults();
      if (submissionId && loaded?.submissionId !== submissionId) {
        try {
          const response = await fetch(
            `/api/results-record?submission=${encodeURIComponent(submissionId)}`
          );
          if (response.ok) {
            const body = (await response.json()) as {
              record?: {
                submissionId: string;
                likert: AssessmentRecord["likert"];
                risks: string[];
                firstName: string;
                lastName: string;
                email: string;
                savedAt: string;
              };
            };
            if (body.record) {
              loaded = {
                ...emptyRecord(),
                likert: body.record.likert,
                risks: body.record.risks,
                contact: {
                  ...emptyRecord().contact,
                  firstName: body.record.firstName,
                  lastName: body.record.lastName,
                  email: body.record.email,
                },
                submissionId: body.record.submissionId,
                completedAt: body.record.savedAt,
              };
              saveResults(loaded);
            }
          }
        } catch {
          // Keep the copy already stored in this browser.
        }
      }
      if (cancelled) return;
      if (loaded && !loaded.submissionId) {
        loaded.submissionId = crypto.randomUUID();
        saveResults(loaded);
      }
      setRecord(loaded);
      if (rateLimited) {
        setLeadLimited(true);
        setPriorityStatus(loaded?.prioritiesSubmittedAt ? "sent" : "limited");
      } else if (loaded?.prioritiesSubmittedAt) {
        setPriorityStatus("sent");
      }
      setReady(true);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [rateLimited, submissionId]);

  const multiCompanyActive = record
    ? isActiveMultiCompanyAssessment(record)
    : false;

  const scorecard = useMemo(() => {
    if (!record?.completedAt || !multiCompanyActive) return null;
    return scoreMultiCompanyAssessment(record);
  }, [record, multiCompanyActive]);

  const scores = useMemo(() => {
    if (!record?.completedAt) return null;
    if (scorecard) {
      const combined = scorecard.combined;
      const base = scoreAssessment(record.likert, allRisksUnion(record));
      if (!combined.overallAvailable || combined.overallPercent === null) {
        return { ...base, overallAvailable: combined.overallAvailable };
      }
      const tier = combined.tier;
      return {
        ...base,
        percent: combined.overallPercent,
        displayPercent: combined.overallDisplayPercent,
        tier,
        overallAvailable: true,
        areasWorthExploring: scorecard.combined.categories
          .filter((category) => category.enough)
          .sort((a, b) => (a.percent ?? 0) - (b.percent ?? 0))
          .slice(0, 2),
        categories: scorecard.combined.categories,
        criticalAttention: scorecard.companies.some(
          (column) => column.scores.criticalAttention
        ),
        businessImpact: scorecard.companies.some(
          (column) => column.scores.businessImpact
        ),
      };
    }
    return scoreAssessment(record.likert, record.risks);
  }, [record, scorecard]);

  const routing = useMemo(() => {
    if (!record || !multiCompanyActive || !scorecard) return null;
    return routingForRecord(record);
  }, [record, multiCompanyActive, scorecard]);

  useEffect(() => {
    if (seededAreas.current || !scores?.overallAvailable) return;
    seededAreas.current = true;
  if (multiCompanyActive && scorecard && routing) {
      const seed = seedMultiCompanyAreaSelection(scorecard, routing);
      setSharedAreas(seed.sharedAreas);
      setCompanyAreas(
        Object.fromEntries(
          Object.entries(seed.companyAreas).map(([key, ids]) => [key, [...ids]])
        )
      );
      setSelectedAreas(seed.sharedAreas);
    } else {
      setSelectedAreas(scores.areasWorthExploring.map((area) => area.id));
    }
  }, [scores, multiCompanyActive, scorecard, routing]);

  if (!ready) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-muted-foreground">
        Preparing your results…
      </div>
    );
  }

  if (!record?.completedAt || !scores) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-heading text-2xl font-bold text-forest">
          No completed assessment yet
        </h1>
        <p className="mt-3 text-muted-foreground">
          Complete the People &amp; Growth Readiness Assessment to see your
          score, results in six key areas, and recommended next steps.
        </p>
        <Link
          href="/assessment"
          className={cn(
            buttonVariants(),
            "mt-6 inline-flex h-11 px-5 font-semibold"
          )}
        >
          Begin the assessment
        </Link>
      </div>
    );
  }

  const copy = scores.tier ? resultCopy(scores.tier) : null;
  const firstName = record.contact.firstName.trim() || "there";
  const recommendedAreas = complianceCategoryIds(
    multiCompanyActive ? allRisksUnion(record) : record.risks
  );

  function persist(next: AssessmentRecord) {
    setRecord(next);
    saveResults(next);
  }

  function setOutcome(label: string, nextChecked: boolean) {
    if (!record) return;
    const selected = new Set(record.outcomes);
    if (nextChecked) {
      if (selected.has(label) || selected.size >= 3) return;
      selected.add(label);
    } else {
      selected.delete(label);
    }
    persist({
      ...record,
      outcomes: Array.from(selected),
      outcomeOther: selected.has(OTHER_OUTCOME) ? record.outcomeOther : "",
    });
    if (
      priorityStatus !== "sending" &&
      priorityStatus !== "sent" &&
      priorityStatus !== "limited"
    ) {
      setPriorityStatus("idle");
      setPriorityError("");
    }
  }

  function validatePriorities(current: AssessmentRecord): string | null {
    if (current.outcomes.length === 0) {
      return "Please select at least one outcome that matters most.";
    }
    if (current.outcomes.includes(OTHER_OUTCOME) && !current.outcomeOther.trim()) {
      return "Please describe the other outcome that matters most.";
    }
    if (!current.timeline.trim()) {
      return "Please tell us when you would ideally begin.";
    }
    return null;
  }

  async function savePriorities(
    current: AssessmentRecord,
    options: { requireComplete: boolean; closeForm: boolean }
  ) {
    if (leadLimited || priorityStatus === "limited") {
      setLeadLimited(true);
      setPriorityStatus("limited");
      return false;
    }

    if (options.requireComplete) {
      const message = validatePriorities(current);
      if (message) {
        setPriorityStatus("error");
        setPriorityError(message);
        return false;
      }
    } else if (!hasPriorities(current)) {
      return true;
    }

    const fingerprint = prioritiesFingerprint(current);
    if (
      alreadySentPriorities(current) ||
      sendingFingerprint.current === fingerprint
    ) {
      if (options.closeForm) setPriorityStatus("sent");
      return true;
    }

    setPriorityError("");
    if (options.closeForm) setPriorityStatus("sending");
    sendingFingerprint.current = fingerprint;

    const result = await postResultsPriorities(current);
    if (!result.ok) {
      sendingFingerprint.current = null;
      setPriorityStatus("error");
      setPriorityError(
        "Your priorities could not be sent. Please try again or email staceykay@scalemakerhr.com."
      );
      return false;
    }

    persist({
      ...current,
      prioritiesSubmittedAt: new Date().toISOString(),
      prioritiesFingerprint: fingerprint,
    });
    setPriorityStatus("sent");
    return true;
  }

  async function submitPriorities(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!record) return;
    await savePriorities(record, { requireComplete: true, closeForm: true });
  }

  function systemsContext(current: AssessmentRecord): SystemsContext {
    return {
      states: current.profile.states,
      q8: current.likert.q8,
      q21: current.likert.q21,
      risks: current.risks,
    };
  }

  async function submitSystems(current: AssessmentRecord) {
    const answers = current.systems ?? emptySystemsAnswers();
    const fingerprint = systemsFingerprint(answers);
    const next: AssessmentRecord = {
      ...current,
      systems: answers,
      systemsSubmittedAt: new Date().toISOString(),
      systemsFingerprint: fingerprint,
      systemsDismissed: false,
    };
    persist(next);
    if (current.systemsFingerprint === fingerprint && current.systemsSubmittedAt) {
      setSystemsStatus("idle");
      setSystemsError("");
      return;
    }
    if (!next.submissionId || !next.systems) {
      setSystemsStatus("idle");
      return;
    }
    setSystemsStatus("sending");
    setSystemsError("");
    const response = await fetch("/api/results-record", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ submissionId: next.submissionId, systems: next.systems }),
    });
    if (!response.ok) {
      setSystemsStatus("error");
      setSystemsError(
        "We saved your Systems Score on this page. We could not email it just now."
      );
      return;
    }
    setSystemsStatus("idle");
  }

  function onScheduleClick() {
    if (!record) return;
    if (leadLimited || priorityStatus === "limited") return;
    if (!hasPriorities(record) && !alreadySentPriorities(record)) return;
    setPriorityStatus("sending");
    void savePriorities(record, { requireComplete: false, closeForm: true });
  }

  return (
    <>
      {hostMode ? <ConsultantHostBanner showEndSession step="results" /> : null}
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="text-sm font-medium text-sage">
        People &amp; Growth Readiness Assessment
      </p>
      <h1 className="mt-2 font-heading text-3xl font-bold text-forest">
        {firstName}, your results
      </h1>
      <p className="mt-2 text-muted-foreground">
        {record.contact.businessName}
      </p>
      {leadLimited && <AssessmentRateLimitNotice className="mt-6 rounded-lg border border-sage/40 bg-white px-4 py-3 text-sm leading-relaxed text-foreground" />}

      <Card className="mt-8">
        <CardContent className="space-y-3 pt-2">
          {scores.overallAvailable && copy && scores.displayPercent !== null ? (
            <>
              <p className="text-sm font-medium text-sage">{copy.name}</p>
              <EvidenceTag className="mt-1" />
              <p className="font-heading text-5xl font-bold text-forest">
                {scores.displayPercent}%
              </p>
              <p className="text-sm text-muted-foreground">
                Overall People &amp; Growth Readiness Score
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground">{RESULTS_CAVEAT}</p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-sage">Not enough information</p>
              <p className="text-sm leading-relaxed text-foreground">
                {INSUFFICIENT_OVERALL_MESSAGE}
              </p>
              <p className="text-sm text-muted-foreground">
                Scored statements: {scores.scoredCount} of 18.
              </p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {scores.categories
                  .filter((category) => !category.enough)
                  .map((category) => (
                    <li key={category.id}>
                      {category.name}: {category.scoredCount} of 3 statements scored
                    </li>
                  ))}
              </ul>
              {record.resumeToken ? (
                <Link
                  href={`/assessment?resume=${encodeURIComponent(record.resumeToken)}`}
                  className={cn(buttonVariants(), "mt-4 inline-flex h-11 px-5 font-semibold")}
                >
                  {UPDATE_YOUR_ANSWERS_LABEL}
                </Link>
              ) : null}
            </>
          )}
          {scores.limitedInformation ? (
            <p className="rounded-lg border border-sage/40 bg-secondary/40 px-3 py-2 text-sm leading-relaxed">
              {limitedInformationNote(scores.dontKnowCount, scores.scoredCount)}
            </p>
          ) : null}
          <div className="mt-4">
            <AutoEmailResults record={record} onPersist={persist} />
          </div>
        </CardContent>
      </Card>

      {systemsMapEnabled && record.systemsSubmittedAt && record.systems ? (
        <>
          {systemsError ? (
            <p
              role="alert"
              className="mt-6 rounded-lg border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive"
            >
              {systemsError}
            </p>
          ) : null}
          {systemsStatus === "limited" ? (
            <AssessmentRateLimitNotice className="mt-6" />
          ) : null}
          <SystemsScoreCard
            answers={record.systems}
            context={systemsContext(record)}
            onEdit={() => {
              setSystemsError("");
              persist({ ...record, systemsSubmittedAt: null });
            }}
          />
        </>
      ) : null}
      {systemsMapEnabled && !record.systemsSubmittedAt && record.systemsDismissed ? (
        <section className="mt-8 rounded-xl border bg-white p-5">
          <h2 className="font-heading text-xl font-semibold text-forest">{systemsIntro.heading}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{systemsIntro.optional}</p>
          <Button
            type="button"
            variant="outline"
            className="mt-4 h-11 px-5"
            onClick={() => persist({ ...record, systemsDismissed: false })}
          >
            {systemsIntro.reopen}
          </Button>
        </section>
      ) : null}
      {systemsMapEnabled && !record.systemsSubmittedAt && !record.systemsDismissed ? (
        <SystemsMap
          answers={record.systems ?? emptySystemsAnswers()}
          onChange={(systems) => persist({ ...record, systems })}
          onSkip={() => persist({ ...record, systemsDismissed: true })}
          onSubmit={() => void submitSystems(record)}
          submitting={systemsStatus === "sending"}
          error={systemsError}
        />
      ) : null}

      <HrisResultsBlock />

      {scores.criticalAttention && (
        <Card className="mt-6 ring-destructive/30">
          <CardHeader>
            <CardTitle>An area may require prompt attention</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              One or more of your responses identified an employee-relations,
              pay-practice, policy or documentation concern that may warrant
              prompt professional review.
            </p>
            <p>
              Your overall score measures the strength of your general people
              practices. It does not eliminate the importance of addressing a
              specific concern.
            </p>
            <p>
              We recommend discussing the matter confidentially with an
              experienced HR professional. Depending on the circumstances,
              consultation with qualified employment counsel may also be
              appropriate.
            </p>
            <p>
              Please do not submit employee names, medical information or
              confidential details through this assessment.
            </p>
            <p>
              Email{" "}
              <a className="font-semibold text-forest underline-offset-4 hover:underline" href={`mailto:${CONTACT_EMAIL}`}>
                {CONTACT_EMAIL}
              </a>{" "}
              or call{" "}
              <a className="font-semibold text-forest underline-offset-4 hover:underline" href={`tel:${CONTACT_PHONE_TEL}`}>
                {CONTACT_PHONE_DISPLAY}
              </a>
              .
            </p>
          </CardContent>
        </Card>
      )}

      {scores.businessImpact && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>
              People issues may be affecting business performance
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
            <p>
              Your responses suggest that recruiting, turnover, employee
              concerns or management workload may be affecting the
              business&apos;s performance, leadership capacity or ability to
              grow.
            </p>
            <p>A focused review can help determine whether the best response is:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>A defined HR project</li>
              <li>Development and support for an internal HR resource</li>
              <li>Ongoing fractional HR support</li>
              <li>Preparation for an internal HR position</li>
            </ul>
          </CardContent>
        </Card>
      )}

      {copy ? (
        <div className="mt-8 space-y-4 text-sm leading-relaxed whitespace-pre-line text-foreground">
          {copy.summary}
        </div>
      ) : null}

      {scorecard ? <MultiCompanyScorecard scorecard={scorecard} /> : null}

      {!scorecard ? (
      <section className="mt-10">
        <h2 className="font-heading text-xl font-semibold text-forest">
          Results in six key areas
        </h2>
        <div className="mt-4 space-y-4">
          {scores.categories.map((category) => (
            <div key={category.id}>
              <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-sm font-medium">{category.name}</p>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <p className="text-sm tabular-nums text-muted-foreground">
                    {category.enough && category.displayPercent !== null
                      ? `${category.displayPercent}%`
                      : "Not enough information"}
                  </p>
                  {shouldShowSelfReportedLabel(category) ? <EvidenceTag /> : null}
                </div>
              </div>
              {category.note && category.enough ? (
                <p className="mb-1 text-xs text-muted-foreground">{category.note}</p>
              ) : null}
              <div className="h-2 overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-sage"
                  style={{
                    width: `${category.enough && category.displayPercent !== null ? category.displayPercent : 0}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
        <EvidenceLabelsFootnote className="mt-4" />
      </section>
      ) : null}

      {scores.areasWorthExploring.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-heading text-xl font-semibold text-forest">
            Areas worth exploring
          </h2>
          <ul className="mt-4 space-y-3">
            {scores.areasWorthExploring.map((category) => (
              <li key={category.id} className="rounded-lg border bg-white px-4 py-3 text-sm">
                <span className="font-medium">{category.name}</span>
                {category.displayPercent !== null ? (
                  <span className="text-muted-foreground"> · {category.displayPercent}%</span>
                ) : null}
                {category.note ? (
                  <span className="mt-1 block text-muted-foreground">{category.note}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {copy ? (
      <section className="mt-10">
        <h2 className="font-heading text-xl font-semibold text-forest">
          Recommended next steps
        </h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed">
          {copy.nextSteps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">
            Recommended level of support:{" "}
          </span>
          {copy.support}
        </p>
      </section>
      ) : null}

      <section className="mt-10">
        <h2 className="font-heading text-xl font-semibold text-forest">
          Tell us what matters most
        </h2>
        {priorityStatus === "limited" ? (
          <div className="mt-4">
            <AssessmentRateLimitNotice />
          </div>
        ) : priorityStatus === "sending" || priorityStatus === "sent" ? (
          <div className="mt-4 space-y-4 rounded-xl border bg-white p-5">
            <p className="font-medium text-forest">
              {priorityStatus === "sending"
                ? "Saving your priorities…"
                : "Thank you. We received your priorities."}
            </p>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {formatWhatMatters(record.outcomes, record.outcomeOther) ||
                "No additional outcomes selected."}
              {record.timeline ? ` · ${record.timeline}` : ""}
            </p>
          </div>
        ) : (
          <form onSubmit={submitPriorities} className="mt-2">
            <p className="text-sm text-muted-foreground">
              Select up to three outcomes that would be most valuable to your
              business. Opening the project-plan consult also saves these answers.
              You do not need a separate submit first.
            </p>
            <div className="mt-4 space-y-2">
              {OUTCOME_OPTIONS.map((option) => {
                const checked = record.outcomes.includes(option);
                return (
                  <div key={option} className="space-y-2">
                    <div
                      className="flex cursor-pointer items-start gap-3 rounded-lg border bg-white p-3 text-sm"
                      onClick={() => setOutcome(option, !checked)}
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) =>
                          setOutcome(option, value === true)
                        }
                        onClick={(event) => event.stopPropagation()}
                        className="mt-0.5"
                      />
                      {option}
                    </div>
                    {option === OTHER_OUTCOME && checked && (
                      <label className="block space-y-2 text-sm font-medium">
                        What else matters most?
                        <Input
                          value={record.outcomeOther}
                          onChange={(event) => {
                            persist({
                              ...record,
                              outcomeOther: event.target.value,
                            });
                            setPriorityStatus("idle");
                            setPriorityError("");
                          }}
                          placeholder="Describe the outcome that matters most"
                          className="h-11"
                          maxLength={300}
                          autoComplete="off"
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
            <label className="mt-6 block space-y-2 text-sm font-medium">
              When would you ideally begin addressing these needs?
              <select
                className="mt-2 h-11 w-full rounded-lg border border-input bg-white px-3 text-sm font-normal"
                value={record.timeline}
                onChange={(event) => {
                  persist({ ...record, timeline: event.target.value });
                  setPriorityStatus("idle");
                  setPriorityError("");
                }}
              >
                <option value="">Select an option</option>
                {TIMELINE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-6 block space-y-2 text-sm font-medium">
              Which are you interested in exploring? (optional)
              <select
                className="mt-2 h-11 w-full rounded-lg border border-input bg-white px-3 text-sm font-normal"
                value={record.interest}
                onChange={(event) => {
                  persist({ ...record, interest: event.target.value });
                  setPriorityStatus("idle");
                  setPriorityError("");
                }}
              >
                <option value="">Select an option</option>
                <option value="consulting">Consulting</option>
                <option value="hris">Scalemaker HRis</option>
                <option value="both">Both</option>
              </select>
              <span className="block text-xs font-normal text-muted-foreground">
                Not sure yet? Leave it blank. We&apos;ll talk it through.
              </span>
            </label>
            {priorityError && (
              <p
                role="alert"
                className="mt-4 rounded-lg border border-destructive/30 bg-white px-4 py-3 text-sm text-destructive"
              >
                {priorityError}
              </p>
            )}
            <Button type="submit" className="mt-6 h-11 px-5 font-semibold">
              Submit what matters most
            </Button>
            <SubmitConsent />
          </form>
        )}
      </section>

      {scores.overallAvailable && multiCompanyActive && scorecard && routing ? (
        <MultiCompanyPlanAreaOffer
          companies={record.multiCompany.companies}
          routing={routing}
          groupId={ensureGroupId(record.multiCompany).groupId ?? record.submissionId ?? ""}
          sharedAreas={sharedAreas}
          companyAreas={companyAreas}
          sharedChoices={scores.categories.map((area) => ({
            id: area.id,
            name: area.name,
            percent: area.displayPercent,
            recommended: recommendedAreas.has(area.id),
          }))}
          companyChoices={Object.fromEntries(
            scorecard.companies.map((column) => [
              String(column.companyIndex),
              column.scores.categories.map((area) => ({
                id: area.id,
                name: area.name,
                percent: area.displayPercent,
                recommended: complianceCategoryIds(
                  risksForCompany(record, column.companyIndex)
                ).has(area.id),
              })),
            ])
          )}
          notices={{ shared: areaNotice, companies: companyAreaNotices }}
          assessmentId={record.submissionId ?? ""}
          email={record.contact.email}
          name={`${record.contact.firstName} ${record.contact.lastName}`.trim()}
          onToggleShared={(id) => {
            setAreaNotice("");
            setSharedAreas((current) => {
              if (current.includes(id)) return current.filter((areaId) => areaId !== id);
              if (current.length >= 4) {
                setAreaNotice(PLAN_MAX_NOTICE);
                return current;
              }
              return [...current, id];
            });
            setSelectedAreas((current) => {
              if (current.includes(id)) return current.filter((areaId) => areaId !== id);
              if (current.length >= 4) return current;
              return [...current, id];
            });
          }}
          onToggleCompany={(companyIndex, id) => {
            const key = String(companyIndex);
            setCompanyAreaNotices((current) => ({ ...current, [key]: "" }));
            setCompanyAreas((current) => {
              const selected = current[key] ?? [];
              if (selected.includes(id)) {
                return { ...current, [key]: selected.filter((areaId) => areaId !== id) };
              }
              if (selected.length >= 4) {
                setCompanyAreaNotices((notices) => ({
                  ...notices,
                  [key]: PLAN_MAX_NOTICE,
                }));
                return current;
              }
              return { ...current, [key]: [...selected, id] };
            });
          }}
          onContinue={onScheduleClick}
        />
      ) : scores.overallAvailable ? (
        <PlanAreaOffer
          areas={scores.categories.map((area) => ({
            id: area.id,
            name: area.name,
            percent: area.displayPercent,
            recommended: recommendedAreas.has(area.id),
          }))}
          selected={selectedAreas}
          notice={areaNotice}
          assessmentId={record.submissionId ?? ""}
          email={record.contact.email}
          name={`${record.contact.firstName} ${record.contact.lastName}`.trim()}
          onToggle={(id) => {
            setAreaNotice("");
            setSelectedAreas((current) => {
              if (current.includes(id)) return current.filter((areaId) => areaId !== id);
              if (current.length >= 4) {
                setAreaNotice(PLAN_MAX_NOTICE);
                return current;
              }
              return [...current, id];
            });
          }}
          onContinue={onScheduleClick}
        />
      ) : null}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button
          variant="outline"
          className="h-11 px-5"
          onClick={() => {
            clearResults();
            clearProgress();
            window.location.href = "/assessment";
          }}
        >
          Start a new assessment
        </Button>
        <Link
          href="/"
          className={cn(buttonVariants({ variant: "ghost" }), "h-11 px-5")}
        >
          Return home
        </Link>
      </div>
    </div>
    </>
  );
}
