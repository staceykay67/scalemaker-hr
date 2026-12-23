import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { setAnalyticsTrackForTests, trackSiteEvent } from "@/lib/analytics";

describe("trackSiteEvent", () => {
  afterEach(() => {
    setAnalyticsTrackForTests(null);
  });

  it("no-ops on the server", () => {
    setAnalyticsTrackForTests(() => {
      throw new Error("should not run on server");
    });
    trackSiteEvent({ name: "assessment_started" });
  });

  it("forwards only sanitized PII-free props when a tracker is injected in the browser", async () => {
    const { Window } = await import("happy-dom");
    const previous = globalThis.window;
    const win = new Window();
    // @ts-expect-error test harness
    globalThis.window = win;

  const calls: Array<{ name: string; data?: Record<string, string> }> = [];
    setAnalyticsTrackForTests((name, data) => {
      calls.push({ name, data });
    });

    trackSiteEvent({
      name: "contact_submit",
      data: { topic: "consultation", employeeBand: "10 to 24" },
    });

    assert.equal(calls.length, 1);
    assert.equal(calls[0].name, "contact_submit");
    assert.deepEqual(calls[0].data, { topic: "consultation", employeeBand: "10 to 24" });

    // @ts-expect-error restore
    globalThis.window = previous;
    await win.close();
  });
});