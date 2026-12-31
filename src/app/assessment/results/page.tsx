import type { Metadata } from "next";
import { ResultsView } from "@/components/results-view";
import { readConsultantHostModeEnabled } from "@/lib/consultant-host-server";
import { systemsMapEnabled } from "@/lib/systems-flag";

export const metadata: Metadata = {
  title: "Your assessment results",
  description:
    "Your People & Growth Readiness Score, results in six key areas, and recommended next steps from Scalemaker HR.",
};

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: Promise<{ limited?: string; submission?: string }>;
}) {
  const params = await searchParams;
  const hostMode = await readConsultantHostModeEnabled();
  return (
    <ResultsView
      rateLimited={params.limited === "1"}
      systemsMapEnabled={systemsMapEnabled()}
      submissionId={params.submission ?? ""}
      hostMode={hostMode}
    />
  );
}
