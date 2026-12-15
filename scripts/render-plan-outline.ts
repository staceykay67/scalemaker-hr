import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildPlanOutlinePdf } from "@/lib/plan-outline-pdf";
import type { PlanOutlineArea, PlanOutlineInput } from "@/lib/plan-outline";

const AREAS: PlanOutlineArea[] = [
  { name: "HR Foundation and Compliance", percent: 53 },
  { name: "Leadership and Accountability", percent: 53 },
  { name: "Hiring, Onboarding and Retention", percent: 67 },
  { name: "Performance and Employee Relations", percent: 80 },
  { name: "HR Systems and Internal Support", percent: 60 },
  { name: "Growth and Workforce Readiness", percent: 50 },
];

function outline(focusAreaNames: string[]): PlanOutlineInput {
  return {
    preparedFor: "John Bytheway",
    overallPercent: 60,
    tierName: "Growth Constrained",
    areas: AREAS,
    focusAreaNames,
    resultsUrl:
      "https://www.scalemakerhr.com/assessment/results?submission=41b9e1fb-297d-420a-bf09-618e0a224c69",
    date: new Date("2026-12-04T12:00:00-07:00"),
    timeZone: "America/Phoenix",
  };
}

async function main() {
  const outDir = process.argv[2] || join(process.cwd(), "tmp/plan-outline");
  mkdirSync(outDir, { recursive: true });

  const two = await buildPlanOutlinePdf(
    outline(["Growth and Workforce Readiness", "HR Foundation and Compliance"])
  );
  const fourFocus = [
    "Growth and Workforce Readiness",
    "HR Foundation and Compliance",
    "Leadership and Accountability",
    "HR Systems and Internal Support",
  ];
  const four = await buildPlanOutlinePdf(outline(fourFocus));

  const twoPath = join(outDir, "john-bytheway-2-area-plan-outline.pdf");
  const fourPath = join(outDir, "john-bytheway-4-area-plan-outline.pdf");
  writeFileSync(twoPath, two.bytes);
  writeFileSync(fourPath, four.bytes);
  console.log(`Wrote ${twoPath} (${two.pageCount} page, ${two.bytes.length} bytes)`);
  console.log(`Wrote ${fourPath} (${four.pageCount} page, ${four.bytes.length} bytes)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
