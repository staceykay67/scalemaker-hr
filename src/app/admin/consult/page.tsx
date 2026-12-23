import { AdminConsultClient } from "@/components/admin-consult-client";

export const metadata = {
  title: "Consult admin",
  robots: { index: false, follow: false },
};

export default async function AdminConsultPage({
  searchParams,
}: {
  searchParams: Promise<{ assessmentId?: string }>;
}) {
  const params = await searchParams;
  const initialAssessmentId = params.assessmentId?.trim() ?? "";
  return <AdminConsultClient initialAssessmentId={initialAssessmentId} />;
}