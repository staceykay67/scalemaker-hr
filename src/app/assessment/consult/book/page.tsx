import type { Metadata } from "next";
import { ConsultBooking } from "@/components/consult-booking";

export const metadata: Metadata = {
  title: "Book your walkthrough",
  description: "Choose a time for your paid Scalemaker HR project-plan walkthrough call.",
  robots: { index: false, follow: false },
};

export default async function ConsultBookPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; assessmentId?: string }>;
}) {
  const params = await searchParams;
  return (
    <ConsultBooking sessionId={params.session_id ?? ""} assessmentId={params.assessmentId ?? ""} />
  );
}