import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { GlobalWindow } from "happy-dom";

const dom = new GlobalWindow({ url: "http://127.0.0.1:43127/assessment/consult/book" });
Object.assign(globalThis, {
  window: dom,
  document: dom.document,
  HTMLElement: dom.HTMLElement,
  HTMLDialogElement: dom.HTMLDialogElement,
  Node: dom.Node,
  requestAnimationFrame: (callback: FrameRequestCallback) =>
    dom.setTimeout(() => callback(Date.now()), 16) as unknown as number,
  cancelAnimationFrame: (id: number) => dom.clearTimeout(id),
  IS_REACT_ACT_ENVIRONMENT: true,
});

describe("ConsultWebsiteIntakeSection", () => {
  afterEach(() => {
    dom.document.body.innerHTML = "";
  });

  it("renders the how-we-use dialog with exact title and bullets", async () => {
    const { createElement, act } = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { ConsultWebsiteHowWeUseDialog } = await import(
      "@/components/consult-website-how-we-use-dialog"
    );
    const { WEBSITE_HOW_WE_USE_BULLETS, WEBSITE_HOW_WE_USE_TITLE } = await import(
      "@/lib/consult-website-intake"
    );

    const host = dom.document.createElement("div");
    dom.document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => {
      root.render(createElement(ConsultWebsiteHowWeUseDialog, { open: true, onClose: () => {} }));
    });

    const dialog = host.querySelector("dialog");
    assert.ok(dialog);
    assert.ok((dialog?.getAttribute("aria-labelledby")?.length ?? 0) > 0);
    assert.match(host.textContent ?? "", new RegExp(WEBSITE_HOW_WE_USE_TITLE));
    for (const bullet of WEBSITE_HOW_WE_USE_BULLETS) {
      assert.equal((host.textContent ?? "").includes(bullet), true, `missing bullet: ${bullet}`);
    }

    await act(async () => {
      root.unmount();
    });
  });

  it("skips live website checks when no website is checked", async () => {
    const { createElement, act } = await import("react");
    const { createRoot } = await import("react-dom/client");
    const { ConsultWebsiteIntakeSection } = await import(
      "@/components/consult-website-intake-section"
    );

    let fetches = 0;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      fetches += 1;
      return new Response(JSON.stringify({ ok: true, reachable: true }), { status: 200 });
    }) as typeof fetch;

  try {
      const host = dom.document.createElement("div");
      dom.document.body.appendChild(host);
      const root = createRoot(host);
      await act(async () => {
        root.render(
          createElement(ConsultWebsiteIntakeSection, {
            value: "",
            noWebsite: true,
            onWebsiteChange: () => {},
            onNoWebsiteChange: () => {},
          })
        );
      });
      const input = host.querySelector("input[type='text'], input:not([type])");
      assert.ok(input);
      assert.equal((input as HTMLInputElement).disabled, true);
      assert.equal(fetches, 0);

      await act(async () => {
        root.unmount();
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});