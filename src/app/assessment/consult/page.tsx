import type { Metadata } from "next";
import { ConsultCheckout } from "@/components/consult-checkout";

export const metadata: Metadata = {
  title: "Project-plan consult",
  description: "Book a paid 90-day project-plan consult and Project Plan Review with Scalemaker HR.",
  robots: { index: false, follow: false },
};

export default async function ConsultPage({
  searchParams,
}: {
  searchParams: Promise<{
    assessmentId?: string;
    canceled?: string;
    areas?: string;
    groupId?: string;
    companyAreas?: string;
  }>;
}) {
  const params = await searchParams;
  return (
    <ConsultCheckout
      initialAssessmentId={params.assessmentId ?? ""}
      initialAreas={params.areas ?? ""}
      initialGroupId={params.groupId ?? ""}
      initialCompanyAreas={params.companyAreas ?? ""}
      canceled={params.canceled === "1"}
    />
  );
}
