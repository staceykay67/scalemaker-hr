import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  PHASE_ANGLES,
  PHASE_ARROWS,
  clockwiseArcPath,
  clockwiseSweepDeg,
  nodeHalfAngleDeg,
  ARROW_EDGE_GAP_DEG,
} from "@/components/how-we-work-cycle-arcs";

describe("how-we-work-cycle-arcs", () => {
  it("draws four phase arrows with equal clockwise sweep", () => {
    assert.equal(PHASE_ARROWS.length, 4);
    assert.equal(PHASE_ANGLES.length, 4);

    const sweeps = PHASE_ARROWS.map((arrow) => {
      assert.equal(arrow.clockwise, true);
      return clockwiseSweepDeg(arrow.from, arrow.to);
    });

    const [first, ...rest] = sweeps;
    for (const sweep of rest) {
      assert.ok(
        Math.abs(sweep - first) < 0.001,
        `expected sweep ${sweep} to equal ${first}`
      );
    }

    const trim = nodeHalfAngleDeg() + ARROW_EDGE_GAP_DEG;
    const expectedSweep = 90 - 2 * trim;
    assert.ok(
      Math.abs(first - expectedSweep) < 0.001,
      `expected sweep ${first} ≈ ${expectedSweep}`
    );
  });

  it("uses a minor clockwise SVG arc for the Evolve → Understand wrap segment", () => {
    const wrap = PHASE_ARROWS[3];
    assert.ok(wrap.from > 90 && wrap.to < 0, "wrap spans the 180° → -90° boundary");

    const sweep = clockwiseSweepDeg(wrap.from, wrap.to);
    assert.ok(sweep > 0 && sweep < 180, `wrap sweep must be minor: ${sweep}`);

    const path = clockwiseArcPath(250, 250, 186, wrap.from, wrap.to, true);
    assert.match(path, /A 186 186 0 0 1 /, "large-arc=0 sweep=1 (clockwise)");
  });
});