import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConsultIntakeForm } from "@/components/consult-intake-form";
import { legacyIntakeRedirectPath } from "@/lib/consult-legacy-intake";

export const metadata: Metadata = {
  title: "Business Profile",
  description: "Short Business Profile for a Scalemaker HR 90-day project-plan consult.",
  robots: { index: false, follow: false },
};

export default async function ConsultIntakePage({
  searchParams,
}: {
  searchParams: Promise<{ assessmentId?: string }>;
}) {
  const params = await searchParams;
  const assessmentId = params.assessmentId ?? "";
  const legacyTarget = await legacyIntakeRedirectPath(assessmentId);
  if (legacyTarget) redirect(legacyTarget);
  return <ConsultIntakeForm initialAssessmentId={assessmentId} />;
}
