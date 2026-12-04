import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

const SRC = path.resolve("src");
const EXTRA = ["README.md", "docs/plan-b-consult.md"];
const DASH = /[—–]/;

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...sourceFiles(full));
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entry.name) || /\.test\.tsx?$/.test(entry.name)) continue;
    found.push(full);
  }
  return found;
}

describe("user-facing copy", () => {
  it("has no em dashes or en dashes in pages, components, or email templates", () => {
    const hits = [
      ...sourceFiles(SRC),
      ...EXTRA.map((file) => path.resolve(file)),
    ].filter((file) => DASH.test(readFileSync(file, "utf8")));
    assert.deepEqual(
      hits.map((file) => path.relative(process.cwd(), file)),
      []
    );
  });

  it("describes the assessment as about 10 minutes and 18 statements", () => {
    const home = readFileSync(path.resolve("src/app/page.tsx"), "utf8");
    assert.match(home, /takes about 10 minutes/);
    assert.match(home, /18 statements across six key areas/);
    assert.equal(home.includes("5-7"), false);
    assert.equal(DASH.test(home), false);
    assert.equal(/30-minute results review/i.test(home), false);
  });

  it("does not offer the complimentary 30-minute review or its calendar", () => {
    const pattern = /calendar\.app\.google|ZFCQCVsqrkq9RUTp6|complimentary 30-minute|30-minute results review/i;
    const hits = sourceFiles(SRC).filter((file) => pattern.test(readFileSync(file, "utf8")));
    assert.deepEqual(
      hits.map((file) => path.relative(process.cwd(), file)),
      []
    );
  });
});
