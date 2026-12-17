import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATEGORIES } from "@/lib/assessment-data";
import {
  planOutlineFilename,
  type PlanOutlineArea,
  type PlanOutlineInput,
} from "@/lib/plan-outline";
import { buildPlanOutlinePdf, tryBuildPlanOutlineAttachment } from "@/lib/plan-outline-pdf";

const AREAS: PlanOutlineArea[] = CATEGORIES.map((category, index) => ({
  name: category.name,
  percent: [53, 53, 67, 80, 60, 50][index],
}));

function johnOutline(focusAreaNames: string[]): PlanOutlineInput {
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

function latin(bytes: Buffer): string {
  return bytes.toString("latin1");
}

describe("plan outline PDF", () => {
  it("builds a one-page branded PDF for the two email focus areas", async () => {
    const input = johnOutline([
      "Growth and Workforce Readiness",
      "HR Foundation and Compliance",
    ]);
    const pdf = await buildPlanOutlinePdf(input);
    assert.equal(pdf.pageCount, 1);
    assert.deepEqual(pdf.focusAreaNames, input.focusAreaNames);
    assert.equal(pdf.filename, "12.04.2026 John Bytheway - Plan outline.pdf");
    assert.ok(pdf.bytes.length > 20_000);
    assert.equal(pdf.bytes.subarray(0, 5).toString(), "%PDF-");
    const body = latin(pdf.bytes);
    assert.match(body, /\/URI\s*\(https:\/\/www\.scalemakerhr\.com\/assessment\/results\?submission=/);
    assert.match(body, /John Bytheway/);
    assert.match(body, /90-Day Project Plan Outline/);
  });

  it("keeps four focus areas on one page or a complete second page", async () => {
    const input = johnOutline([
      "Growth and Workforce Readiness",
      "HR Foundation and Compliance",
      "Leadership and Accountability",
      "HR Systems and Internal Support",
    ]);
    const pdf = await buildPlanOutlinePdf(input);
    assert.ok(pdf.pageCount === 1 || pdf.pageCount === 2);
    assert.equal(pdf.focusAreaNames.length, 4);
    assert.equal(pdf.bytes.subarray(0, 5).toString(), "%PDF-");
    assert.match(latin(pdf.bytes), /\/URI\s*\(https:\/\/www\.scalemakerhr\.com\/assessment\/results/);
  });

  it("logs and returns null when PDF generation throws", async () => {
    const notes: string[] = [];
    const original = console.error;
    console.error = (message?: unknown) => {
      notes.push(String(message));
    };
    const result = await tryBuildPlanOutlineAttachment(johnOutline(["Growth and Workforce Readiness"]), async () => {
      throw new Error("font missing");
    });
    console.error = original;
    assert.equal(result, null);
    assert.match(notes.join("\n"), /Plan outline PDF failed/);
    assert.match(notes.join("\n"), /font missing/);
  });

  it("returns a base64 PDF attachment with the expected filename", async () => {
    const input = johnOutline([
      "Growth and Workforce Readiness",
      "HR Foundation and Compliance",
    ]);
    const attachment = await tryBuildPlanOutlineAttachment(input);
    assert.ok(attachment);
    assert.equal(attachment?.content_type, "application/pdf");
    assert.equal(
      attachment?.filename,
      planOutlineFilename("John Bytheway", input.date as Date, "America/Phoenix")
    );
    const bytes = Buffer.from(attachment?.content ?? "", "base64");
    assert.equal(bytes.subarray(0, 5).toString(), "%PDF-");
  });
});
