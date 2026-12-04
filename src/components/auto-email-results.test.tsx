import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { GlobalWindow } from "happy-dom";
import { emptyRecord } from "@/lib/storage";

const dom = new GlobalWindow({ url: "http://localhost:43127/assessment/results" });
Object.assign(globalThis, {
  window: dom,
  document: dom.document,
  HTMLElement: dom.HTMLElement,
  Node: dom.Node,
  IS_REACT_ACT_ENVIRONMENT: true,
});

const originalFetch = globalThis.fetch;

function record() {
  return {
    ...emptyRecord(),
    submissionId: "assessment-12345678",
    contact: { ...emptyRecord().contact, email: "jordan@example.com", firstName: "Jordan" },
    resultsEmailStatus: "idle" as const,
    resultsEmailAttempts: 0,
  };
}

describe("AutoEmailResults", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    dom.document.body.innerHTML = "";
  });

  it("shows the retry message when the results email fails, instead of staying on the spinner", async () => {
    const { createElement, act } = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { AutoEmailResults } = await import("@/components/auto-email-results");
    let resolveFetch: (response: Response) => void = () => {};
    const pending = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    let calls = 0;
    globalThis.fetch = (() => {
      calls += 1;
      return pending;
    }) as typeof fetch;

    const container = dom.document.createElement("div");
    dom.document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(createElement(AutoEmailResults, { record: record(), onPersist: () => {} }));
    });
    assert.match(container.textContent ?? "", /Emailing a copy of your results/);

    await act(async () => {
      resolveFetch(
        new Response(JSON.stringify({ ok: false, retryAllowed: true }), {
          status: 502,
          headers: { "content-type": "application/json" },
        })
      );
      await pending;
    });

    assert.equal(calls, 1);
    assert.doesNotMatch(container.textContent ?? "", /Emailing a copy of your results/);
    assert.match(container.textContent ?? "", /We couldn't email your results just now/);
    assert.match(container.textContent ?? "", /Try again/);
    await act(async () => {
      root.unmount();
    });
  });
});
