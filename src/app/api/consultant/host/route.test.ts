import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NextRequest } from "next/server";
import {
  CONSULTANT_HOST_COOKIE,
  verifyConsultantHostCookieValue,
} from "@/lib/consultant-host-session";
import { GET } from "@/app/api/consultant/host/route";

describe("GET /api/consultant/host", () => {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    CONSULTANT_HOST_TOKEN: "bookmark-host-token",
    NODE_ENV: "test",
  };
  const originalEnv = process.env;

  it("preserves resume on redirect when both host and resume are present", async () => {
    process.env = { ...originalEnv, ...env };
    const request = new NextRequest(
      "http://localhost:43127/api/consultant/host?host=bookmark-host-token&resume=resume-token-value"
    );
    const response = await GET(request);
    assert.equal(response.status, 303);
    assert.equal(
      response.headers.get("location"),
      "http://localhost:43127/assessment?resume=resume-token-value"
    );
    process.env = originalEnv;
  });

  it("sets the host cookie and redirects to /assessment when the token matches", async () => {
    process.env = { ...originalEnv, ...env };
    const request = new NextRequest(
      "http://localhost:43127/api/consultant/host?host=bookmark-host-token"
    );
    const response = await GET(request);
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), "http://localhost:43127/assessment");
    const cookie = response.cookies.get(CONSULTANT_HOST_COOKIE)?.value ?? "";
    assert.ok(verifyConsultantHostCookieValue(cookie, env));
    process.env = originalEnv;
  });

  it("redirects without setting a cookie when the token is wrong", async () => {
    process.env = { ...originalEnv, ...env };
    const request = new NextRequest("http://localhost:43127/api/consultant/host?host=wrong");
    const response = await GET(request);
    assert.equal(response.status, 303);
    assert.equal(response.cookies.get(CONSULTANT_HOST_COOKIE), undefined);
    process.env = originalEnv;
  });
});