import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CONSULTANT_HOST_HELP_STEPS,
  CONSULTANT_HOST_HELP_TITLE,
  CONSULTANT_HOST_HELP_TROUBLE,
  CONSULTANT_HOST_HELP_TROUBLE_TITLE,
} from "@/lib/consultant-host-help-copy";
import { readConsultantHostModeEnabled } from "@/lib/consultant-host-server";

export const metadata: Metadata = {
  title: "Hosted session help",
  robots: { index: false, follow: false },
};

export default async function HostHelpPage() {
  const hostMode = await readConsultantHostModeEnabled();
  if (!hostMode) {
    redirect("/assessment");
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-10 text-lg leading-relaxed text-forest print:py-6">
      <p className="text-base font-medium text-sage print:hidden">
        <Link href="/assessment" className="underline underline-offset-2">
          Back to assessment
        </Link>
      </p>
      <h1 className="mt-4 font-heading text-3xl font-bold">{CONSULTANT_HOST_HELP_TITLE}</h1>
      <p className="mt-3 text-xl">
        Print this page or keep it open in another tab while you host a client.
      </p>
      <ol className="mt-8 list-decimal space-y-4 pl-6">
        {CONSULTANT_HOST_HELP_STEPS.map((step, index) => (
          <li key={index}>{step}</li>
        ))}
      </ol>
      <h2 className="mt-10 font-heading text-2xl font-semibold">{CONSULTANT_HOST_HELP_TROUBLE_TITLE}</h2>
      <ul className="mt-4 list-disc space-y-2 pl-6">
        {CONSULTANT_HOST_HELP_TROUBLE.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </div>
  );
}