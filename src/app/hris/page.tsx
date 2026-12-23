import type { Metadata } from "next";
import { HrisContent } from "@/components/hris-content";
import { hrisHero } from "@/lib/hris-copy";

export const metadata: Metadata = {
  title: "HR Technology | Scalemaker HRis",
  description: hrisHero.subhead,
  openGraph: {
    title: "Scalemaker HRis | HR technology built around how businesses actually work",
    description: hrisHero.subhead,
  },
};

export default function HrisPage() {
  return <HrisContent />;
}
