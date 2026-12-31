import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";
import { consultCheckoutLinkClientEmail } from "../src/lib/consultant-host-checkout-email";
import { quotePlanAreas } from "../src/lib/plan-pricing";
import { issueConsultantHostCookieValue } from "../src/lib/consultant-host-session";

const OUT = "/opt/cursor/artifacts";
const ORIGIN = "http://127.0.0.1:43127";
const HOST_TOKEN = "artifact-host-token";

async function main() {
  await mkdir(OUT, { recursive: true });

  const quoted = quotePlanAreas(["foundation", "hiring"]);
  if (!quoted.ok) throw new Error("quote failed");
  const email = consultCheckoutLinkClientEmail({
    checkoutUrl: `${ORIGIN}/assessment/consult?assessmentId=assessment-12345678&areas=foundation,hiring`,
    customerName: "Jordan Lee",
    quote: quoted.quote,
    discount: { mode: "percent", percentOff: 25 },
  });
  await writeFile(path.join(OUT, "consultant-host-client-email.html"), email.html, "utf8");

  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH ?? "/usr/local/bin/google-chrome",
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const hostCookie = issueConsultantHostCookieValue({
    CONSULTANT_HOST_TOKEN: HOST_TOKEN,
    NODE_ENV: "development",
  });
  await context.addCookies([
    {
      name: "smhr_consultant_host",
      value: hostCookie,
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      secure: false,
      sameSite: "Lax",
    },
  ]);
  await context.addInitScript(() => {
    localStorage.setItem("smhr-consultant-host-help-seen-v1", "1");
  });

  await context.route("**/api/consult/checkout/send-link", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, sentTo: "jordan@example.com" }),
    });
  });

  const page = await context.newPage();
  await page.goto(`${ORIGIN}/assessment`, { waitUntil: "networkidle" });
  await page.screenshot({
    path: path.join(OUT, "consultant-host-banner-with-help-button.png"),
    fullPage: false,
  });

  await page.getByRole("button", { name: "How this works" }).click();
  await page.getByRole("heading", { name: "How to check out a client" }).waitFor();
  await page.screenshot({
    path: path.join(OUT, "consultant-host-help-modal-open.png"),
    fullPage: false,
  });
  await page.getByRole("button", { name: "Close" }).click();

  await page.goto(
    `${ORIGIN}/assessment/consult?assessmentId=assessment-12345678&areas=foundation,hiring`,
    { waitUntil: "networkidle" }
  );
  await page.getByLabel("Name for the walkthrough").fill("Jordan Lee");
  await page.getByLabel("Email for the receipt and checkout link").fill("jordan@example.com");
  await page.locator('input[type="radio"]').nth(1).check();
  await page.getByText("Jordan Lee will get a link to pay $186.75").waitFor();
  await page.screenshot({
    path: path.join(OUT, "consultant-host-checkout-percent-summary.png"),
    fullPage: true,
  });

  await page.locator('input[type="radio"]').nth(2).check();
  await page.getByRole("button", { name: "Finish for client (complimentary)" }).waitFor();
  await page.screenshot({
    path: path.join(OUT, "consultant-host-checkout-complimentary.png"),
    fullPage: true,
  });

  await page.locator('input[type="radio"]').nth(0).check();
  await page.getByText("will get a link to pay $249").waitFor();
  const sendButton = page.getByRole("button", { name: "Send checkout link to client" });
  await sendButton.waitFor({ state: "visible" });
  await sendButton.click();
  await page.getByText(/Sent!/i).waitFor({ timeout: 15000 });
  await page.screenshot({
    path: path.join(OUT, "consultant-host-send-link-confirmation.png"),
    fullPage: true,
  });

  const emailPage = await context.newPage();
  await emailPage.setContent(email.html, { waitUntil: "networkidle" });
  await emailPage.screenshot({
    path: path.join(OUT, "consultant-host-client-email-render.png"),
    fullPage: true,
  });

  await browser.close();
  console.log("Wrote consultant host screenshots to", OUT);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});