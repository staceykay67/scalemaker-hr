import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it, before, after } from "node:test";
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

const PORT = 43199;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const HOST_TOKEN = "integration-consultant-host-token";
const REPO_ROOT = path.resolve(fileURLToPath(new URL("../..", import.meta.url)));

async function waitForServer(timeoutMs = 120_000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${ORIGIN}/assessment`, { redirect: "manual" });
      if (res.status >= 200 && res.status < 500) return;
    } catch {
      // server still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("timed out waiting for next start");
}

function parseSetCookie(header: string | null): string | null {
  if (!header) return null;
  const first = header.split(/,(?=[^;]+?=)/)[0]?.trim() ?? "";
  const pair = first.split(";")[0]?.trim() ?? "";
  return pair || null;
}

describe("consultant host bookmark (next start)", () => {
  let child: ChildProcess | null = null;

  before(async () => {
    const buildEnv: NodeJS.ProcessEnv = { ...process.env, TZ: "UTC", NODE_ENV: "production" };
    delete buildEnv.RESEND_API_KEY;
    delete buildEnv.DATABASE_URL;
    if (!existsSync(path.join(REPO_ROOT, ".next", "BUILD_ID"))) {
      execSync("npm run build", { cwd: REPO_ROOT, env: buildEnv, stdio: "inherit" });
    }

    const serverEnv: NodeJS.ProcessEnv = {
      ...process.env,
      TZ: "UTC",
      CONSULTANT_HOST_TOKEN: HOST_TOKEN,
      NODE_ENV: "production",
    };
    delete serverEnv.RESEND_API_KEY;
    delete serverEnv.DATABASE_URL;

    child = spawn("npx", ["next", "start", "--port", String(PORT)], {
      cwd: REPO_ROOT,
      env: serverEnv,
      stdio: ["ignore", "pipe", "pipe"],
    });

    await waitForServer();
  });

  after(() => {
    child?.kill("SIGTERM");
  });

  it("serves /assessment?host=<token> via redirect with Set-Cookie", async () => {
    const entry = await fetch(
      `${ORIGIN}/assessment?host=${encodeURIComponent(HOST_TOKEN)}`,
      { redirect: "manual" }
    );
    assert.ok(
      entry.status === 307 || entry.status === 308,
      `expected redirect from assessment page, got ${entry.status}`
    );
    const location = entry.headers.get("location");
    assert.ok(location?.includes("/api/consultant/host"));
    const hostSetupUrl = new URL(location!, ORIGIN).toString();

    const hostSetup = await fetch(hostSetupUrl, { redirect: "manual" });
    assert.equal(hostSetup.status, 303);
    const cookiePair = parseSetCookie(hostSetup.headers.get("set-cookie"));
    assert.ok(cookiePair?.startsWith("smhr_consultant_host="));

    const assessment = await fetch(`${ORIGIN}/assessment`, {
      headers: { cookie: cookiePair! },
      redirect: "manual",
    });
    assert.equal(assessment.status, 200);

    const help = await fetch(`${ORIGIN}/assessment/host-help`, {
      headers: { cookie: cookiePair! },
      redirect: "manual",
    });
    assert.equal(help.status, 200);
  });

  it("does not error on a wrong host token", async () => {
    const hostSetup = await fetch(
      `${ORIGIN}/api/consultant/host?host=${encodeURIComponent("not-the-token")}`,
      { redirect: "manual" }
    );
    assert.equal(hostSetup.status, 303);
    assert.equal(hostSetup.headers.get("set-cookie"), null);

    const assessment = await fetch(`${ORIGIN}/assessment`, { redirect: "manual" });
    assert.equal(assessment.status, 200);
  });
});