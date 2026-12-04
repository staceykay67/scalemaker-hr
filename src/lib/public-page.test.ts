import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fetchPublicPageText, htmlToText } from "@/lib/public-page";

describe("public homepage fetch", () => {
  it("reads text from a public host and strips markup", async () => {
    const seen: string[] = [];
    const result = await fetchPublicPageText("https://example.com/about", {
      lookupHost: async () => ["93.184.216.34"],
      fetchImpl: (async (input: string | URL) => {
        seen.push(String(input));
        return new Response("<html><style>body{}</style><h1>Hello</h1><script>secret()</script><p>team</p></html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        });
      }) as typeof fetch,
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.match(result.text, /Hello team/);
    assert.equal(result.ok && result.text.includes("secret"), false);
    assert.deepEqual(seen, ["https://example.com/about"]);
  });

  it("does not fetch a private address, a local name, or a DNS result that is private", async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return new Response("nope");
    }) as typeof fetch;

    const literal = await fetchPublicPageText("http://127.0.0.1/latest", { fetchImpl });
    const local = await fetchPublicPageText("http://app.local", { fetchImpl });
    const resolved = await fetchPublicPageText("https://example.com", {
      fetchImpl,
      lookupHost: async () => ["10.0.0.4"],
    });
    const metadata = await fetchPublicPageText("http://169.254.169.254", { fetchImpl });

    assert.equal(literal.ok, false);
    assert.equal(local.ok, false);
    assert.equal(resolved.ok, false);
    assert.equal(metadata.ok, false);
    assert.equal(calls, 0);
  });

  it("does not follow a redirect onto a private address", async () => {
    let calls = 0;
    const result = await fetchPublicPageText("https://example.com", {
      lookupHost: async (host) => (host === "example.com" ? ["93.184.216.34"] : ["127.0.0.1"]),
      fetchImpl: (async (input: string | URL) => {
        calls += 1;
        if (String(input).startsWith("https://example.com")) {
          return new Response(null, { status: 302, headers: { location: "http://127.0.0.1/secret" } });
        }
        return new Response("secret", { status: 200, headers: { "content-type": "text/plain" } });
      }) as typeof fetch,
    });
    assert.equal(result.ok, false);
    assert.equal(calls, 1);
    assert.ok(htmlToText("<p>Hello</p>").includes("Hello"));
  });
});
