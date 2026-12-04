import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { GlobalWindow } from "happy-dom";

const dom = new GlobalWindow({ url: "http://localhost:43127/assessment/results" });
Object.assign(globalThis, {
  window: dom,
  document: dom.document,
  HTMLElement: dom.HTMLElement,
  Node: dom.Node,
  requestAnimationFrame: (callback: FrameRequestCallback) =>
    dom.setTimeout(() => callback(Date.now()), 16) as unknown as number,
  cancelAnimationFrame: (id: number) => dom.clearTimeout(id),
  IS_REACT_ACT_ENVIRONMENT: true,
});

describe("Checkbox", () => {
  afterEach(() => {
    dom.document.body.innerHTML = "";
  });

  it("shows a checked box immediately, including when it has focus", async () => {
    const { createElement, act } = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { Checkbox } = await import("@/components/ui/checkbox");
    const host = dom.document.createElement("div");
    dom.document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(createElement(Checkbox, { checked: true, "aria-label": "Hiring" }));
    });
    const box = host.querySelector("[data-slot='checkbox']");
    assert.ok(box);
    assert.equal(box.getAttribute("aria-checked"), "true");
    assert.equal(box.hasAttribute("data-checked"), true);
    const classes = box.className;
    assert.equal(classes.includes("transition-colors"), false);
    assert.equal(classes.includes("data-checked:bg-primary"), true);
    assert.equal(classes.includes("focus-visible:data-checked:bg-primary"), true);
    assert.equal(classes.includes("focus-visible:data-checked:text-primary-foreground"), true);
    await act(async () => {
      root.unmount();
    });
  });
});
