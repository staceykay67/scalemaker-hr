"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ConsultRemainingIntake } from "@/components/consult-remaining-intake";
import { emptyIntake, type IntakeAnswers } from "@/lib/consult-intake";

export function ConsultFollowUpClient({ token }: { token: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [payload, setPayload] = useState<{
    assessmentId: string;
    values: IntakeAnswers;
    intakeComplete: boolean;
    toolsFromAssessment: boolean;
    bookingStart: string | null;
  } | null>(null);

  useEffect(() => {
    if (!token.trim()) {
      setStatus("error");
      setError("This link is not valid.");
      return;
    }
    let cancelled = false;
    void fetch(`/api/consult/follow-up?t=${encodeURIComponent(token)}`)
      .then(async (response) => {
        const body = (await response.json()) as {
          ok?: boolean;
          error?: string;
          assessmentId?: string;
          values?: IntakeAnswers;
          intakeComplete?: boolean;
          toolsFromAssessment?: boolean;
          bookingStart?: string | null;
        };
        if (cancelled) return;
        if (!response.ok || !body.ok || !body.assessmentId) {
          setStatus("error");
          setError(body.error || "This link is not valid.");
          return;
        }
        setPayload({
          assessmentId: body.assessmentId,
          values: { ...emptyIntake(), ...body.values },
          intakeComplete: Boolean(body.intakeComplete),
          toolsFromAssessment: Boolean(body.toolsFromAssessment),
          bookingStart: body.bookingStart ?? null,
        });
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) {
          setStatus("error");
          setError("We could not load your questions.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <p className="text-sm font-medium text-sage">Project-plan consult</p>
      <h1 className="mt-2 font-heading text-3xl font-bold text-forest">Before your walkthrough</h1>
      {status === "loading" ? <p className="mt-4 text-sm text-muted-foreground">Loading…</p> : null}
      {status === "error" ? <p className="mt-4 text-sm text-destructive">{error}</p> : null}
      {status === "ready" && payload ? (
        payload.intakeComplete ? (
          <p className="mt-6 text-sm text-muted-foreground">
            Stacey already has your answers for this call.{" "}
            <Link href="/" className="font-semibold text-forest underline-offset-4 hover:underline">
              Return home
            </Link>
          </p>
        ) : (
          <div className="mt-6 rounded-xl border bg-white p-5">
            <ConsultRemainingIntake
              assessmentId={payload.assessmentId}
              resumeToken={token}
              initialValues={payload.values}
              toolsFromAssessment={payload.toolsFromAssessment}
              showFinishLaterLink={false}
            />
          </div>
        )
      ) : null}
    </div>
  );
}