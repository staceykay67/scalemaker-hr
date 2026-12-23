import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
import { readFileSync } from "node:fs";

const BASE = "http://127.0.0.1:43127";
const OUT = "/opt/cursor/artifacts";

async function main() {
  const home = await fetch(`${BASE}/`);
  if (!home.ok) throw new Error(`Dev server not ready: ${home.status}`);

  const seed = await fetch(`${BASE}/api/dev/seed-paid-consult`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sessionId: "cs_pr61_zero_review",
      assessmentId: "assessment-12345678",
      amountCents: 0,
    }),
  });
  if (!seed.ok) throw new Error(`Seed failed: ${seed.status}`);

  const checkoutSnippet = readFileSync("/agent/repos/scalemaker-hr/src/lib/consult-checkout.ts", "utf8");
  const allowLine = checkoutSnippet
    .split("\n")
    .filter((line) => line.includes("allow_promotion_codes") || line.includes("discounts"))
    .slice(0, 8)
    .join("\n");

  const browser = await chromium.launch({
    headless: true,
    executablePath: "/usr/local/bin/google-chrome",
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

  const proofHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>PR 61 promotion code proof</title>
<style>body{font-family:ui-monospace,Menlo,monospace;padding:24px;max-width:1100px;line-height:1.45}
h1{font-family:Georgia,serif;font-size:22px} pre{background:#f4f1ea;padding:16px;border-radius:8px}</style></head><body>
<h1>Stripe promotion codes (test mode)</h1>
<p>Shareable ?code= links; server pre-applies valid Stripe promotion codes or falls back to manual entry.</p>
<pre>${allowLine.replace(/</g, "&lt;")}</pre>
</body></html>`;
  await page.setContent(proofHtml);
  await page.screenshot({ path: `${OUT}/pr61-promotion-codes-code-proof.png`, fullPage: true });

  await page.goto(`${BASE}/assessment/consult?assessmentId=assessment-12345678&areas=foundation,leadership`, {
    waitUntil: "domcontentloaded",
  });
  await page.evaluate(() => {
    window.sessionStorage.setItem("smhr-promo-code-v1", "SMITH50");
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForSelector("text=Code SMITH50 will be applied at checkout", { timeout: 30000 });
  await page.screenshot({ path: `${OUT}/pr61-promo-code-checkout-note.png`, fullPage: true });

  await page.goto(`${BASE}/assessment/consult/success?session_id=cs_pr61_zero_review`, {
    waitUntil: "networkidle",
  });
  await page.waitForSelector("text=complimentary order", { timeout: 30000 });
  await page.screenshot({ path: `${OUT}/pr61-success-complimentary-order.png`, fullPage: true });

  await page.goto(`${BASE}/assessment/consult/book?session_id=cs_pr61_zero_review`, {
    waitUntil: "networkidle",
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${OUT}/pr61-booking-after-zero-order.png`, fullPage: true });

  await browser.close();
  console.log("Screenshots saved to", OUT);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});