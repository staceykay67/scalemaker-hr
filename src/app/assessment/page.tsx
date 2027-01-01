import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AssessmentWizard } from "@/components/assessment-wizard";
import { readConsultantHostModeEnabled } from "@/lib/consultant-host-server";

export const metadata: Metadata = {
  title: "People & Growth Readiness Assessment",
  description:
    "Complete the complimentary Scalemaker HR assessment and receive your readiness score, results in six key areas, and recommended next steps.",
};

export default async function AssessmentPage({
  searchParams,
}: {
  searchParams: Promise<{ host?: string; resume?: string }>;
}) {
  const params = await searchParams;
  const hostToken = params.host?.trim();
  const resumeToken = params.resume?.trim() ?? "";
  if (hostToken) {
    let destination = `/api/consultant/host?host=${encodeURIComponent(hostToken)}`;
    if (resumeToken) {
      destination += `&resume=${encodeURIComponent(resumeToken)}`;
    }
    redirect(destination);
  }
  const hostMode = await readConsultantHostModeEnabled();
  return <AssessmentWizard hostMode={hostMode} resumeToken={resumeToken} />;
}