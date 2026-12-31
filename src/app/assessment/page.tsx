import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AssessmentWizard } from "@/components/assessment-wizard";
import {
  establishConsultantHostFromToken,
  readConsultantHostModeEnabled,
} from "@/lib/consultant-host-server";

export const metadata: Metadata = {
  title: "People & Growth Readiness Assessment",
  description:
    "Complete the complimentary Scalemaker HR assessment and receive your readiness score, results in six key areas, and recommended next steps.",
};

export default async function AssessmentPage({
  searchParams,
}: {
  searchParams: Promise<{ host?: string }>;
}) {
  const params = await searchParams;
  const enter = await establishConsultantHostFromToken(params.host);
  if (enter === "set") {
    redirect("/assessment");
  }
  const hostMode = await readConsultantHostModeEnabled();
  return <AssessmentWizard hostMode={hostMode} />;
}