import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { GlobalWindow } from "happy-dom";
import { PROMO_CODE_COOKIE, PROMO_CODE_STORAGE_KEY } from "@/lib/promo-code";

describe("promo code browser persistence", () => {
  afterEach(() => {
    // @ts-expect-error cleanup test globals
    delete globalThis.window;
    // @ts-expect-error cleanup test globals
    delete globalThis.document;
  });

  it("captures ?code= on landing and keeps it in sessionStorage and a cookie", async () => {
    const dom = new GlobalWindow({ url: "http://127.0.0.1:43127/assessment?code=smith50" });
    Object.assign(globalThis, { window: dom.window, document: dom.document });

    const { capturePromoCodeFromLocation, loadPromoCode, savePromoCode } = await import(
      "@/lib/promo-code-browser"
    );
    assert.equal(capturePromoCodeFromLocation("?code=smith50"), "SMITH50");
    assert.equal(loadPromoCode(), "SMITH50");
    assert.equal(dom.window.sessionStorage.getItem(PROMO_CODE_STORAGE_KEY), "SMITH50");
    assert.match(dom.document.cookie, new RegExp(`${PROMO_CODE_COOKIE}=SMITH50`));

    savePromoCode("beta10");
    assert.equal(loadPromoCode(), "BETA10");
  });

  it("drops invalid codes from the URL", async () => {
    const dom = new GlobalWindow({ url: "http://127.0.0.1:43127/?code=not%20valid" });
    Object.assign(globalThis, { window: dom.window, document: dom.document });
    const { capturePromoCodeFromLocation, loadPromoCode } = await import("@/lib/promo-code-browser");
    assert.equal(capturePromoCodeFromLocation("?code=not%20valid"), null);
    assert.equal(loadPromoCode(), null);
  });
});