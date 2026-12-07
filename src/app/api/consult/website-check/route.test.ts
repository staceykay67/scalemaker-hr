import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/consult/website-check/route";
import { setPublicPageLookupForTests } from "@/lib/public-page";

const original = { ...process.env };
const originalFetch = globalThis.fetch;

function request(website: string, ip = "203.0.113.10") {
  return new NextRequest("http://localhost:43127/api/consult/website-check", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify({ website }),
  });
}

describe("POST /api/consult/website-check", () => {
  afterEach(() => {
    process.env = { ...original };
    globalThis.fetch = originalFetch;
    setPublicPageLookupForTests(null);
  });

  it("skips partial domains and reports unreachable sites", async () => {
    process.env.WEBSITE_CHECK_RATE_LIMIT_MAX = "100";
    setPublicPageLookupForTests(async () => {
      throw new Error("ENOTFOUND");
    });

    const partial = await POST(request("example"));
    const partialBody = (await partial.json()) as { skipped?: boolean };
    assert.equal(partialBody.skipped, true);

    const unreachable = await POST(request("https://midgetwidget.com/"));
    const body = (await unreachable.json()) as { reachable?: boolean; warning?: string };
    assert.equal(body.reachable, false);
    assert.match(body.warning ?? "", /couldn't find that website/i);
  });

  it("rate limits excessive checks from the same IP", async () => {
    process.env.WEBSITE_CHECK_RATE_LIMIT_MAX = "2";
    process.env.WEBSITE_CHECK_RATE_LIMIT_WINDOW_MINUTES = "15";
    setPublicPageLookupForTests(async () => ["93.184.216.34"]);
    globalThis.fetch = (async () =>
      new Response("<html><body>Hello</body></html>", {
        status: 200,
        headers: { "content-type": "text/html" },
      })) as typeof fetch;

    const ip = "203.0.113.44";
    assert.equal((await POST(request("https://example.com/", ip))).status, 200);
    assert.equal((await POST(request("https://example.org/", ip))).status, 200);
    assert.equal((await POST(request("https://example.net/", ip))).status, 429);
  });
});