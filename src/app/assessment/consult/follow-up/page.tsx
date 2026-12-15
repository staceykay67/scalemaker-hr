import type { Metadata } from "next";
import { ConsultFollowUpClient } from "@/components/consult-follow-up-client";

export const metadata: Metadata = {
  title: "Questions before your walkthrough",
  description: "Finish a few short questions before your Scalemaker HR walkthrough call.",
  robots: { index: false, follow: false },
};

export default async function ConsultFollowUpPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>;
}) {
  const params = await searchParams;
  return <ConsultFollowUpClient token={params.t ?? ""} />;
}