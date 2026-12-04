import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsultSuccess } from "@/components/consult-success";

export const metadata: Metadata = {
  title: "Payment confirmed",
  robots: { index: false, follow: false },
};

export default async function ConsultSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; assessmentId?: string }>;
}) {
  const params = await searchParams;
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl px-4 py-16 text-sm text-muted-foreground">
          Confirming your payment…
        </div>
      }
    >
      <ConsultSuccess sessionId={params.session_id ?? ""} assessmentId={params.assessmentId ?? ""} />
    </Suspense>
  );
}
