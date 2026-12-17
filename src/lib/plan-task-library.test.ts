import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planTaskById, planTasksForArea } from "@/lib/plan-task-library";

describe("plan task library", () => {
  it("looks up tasks by id for single-company plans", () => {
    const task = planTaskById("foundation-i9-audit");
    assert.ok(task);
    assert.equal(task?.scope, "per_company");
  });

  it("filters shared vs company tracks when multiCompany is on", () => {
    const shared = planTasksForArea("leadership", { multiCompany: true, trackKind: "shared" });
    const company = planTasksForArea("foundation", { multiCompany: true, trackKind: "company" });
    assert.ok(shared.every((task) => task.scope === "shared"));
    assert.ok(company.some((task) => task.scope === "per_company"));
  });
});