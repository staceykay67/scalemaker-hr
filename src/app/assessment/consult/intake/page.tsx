import type { Metadata } from "next";
import { ConsultIntakeForm } from "@/components/consult-intake-form";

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
  return <ConsultIntakeForm initialAssessmentId={params.assessmentId ?? ""} />;
}
