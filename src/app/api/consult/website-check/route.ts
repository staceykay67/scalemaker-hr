import { NextRequest, NextResponse } from "next/server";
import { looksLikeCompanyWebsiteDomain, normalizeCompanyWebsite } from "@/lib/company-website";
import { fetchPublicPageText } from "@/lib/public-page";
import { consumeWebsiteCheckRateLimit, getClientIp } from "@/lib/website-check-rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const decision = await consumeWebsiteCheckRateLimit(getClientIp(request.headers));
  if (decision.limited) {
    return NextResponse.json(
      { ok: false, error: "Too many website checks. Try again in a few minutes.", rateLimited: true },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(decision.retryAfterSeconds || 60),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Request body is missing." }, { status: 400 });
  }
  const source = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const raw = typeof source.website === "string" ? source.website.trim() : "";
  if (!raw) {
    return NextResponse.json({ ok: true, skipped: true, reachable: true });
  }
  if (!looksLikeCompanyWebsiteDomain(raw)) {
    return NextResponse.json({ ok: true, skipped: true, reachable: true });
  }

  const normalized = normalizeCompanyWebsite(raw);
  if (!normalized.ok) {
    return NextResponse.json({
      ok: true,
      reachable: false,
      warning: "We couldn't find that website. Please double-check it.",
      reason: normalized.error,
    });
  }

  const result = await fetchPublicPageText(normalized.url);
  if (result.ok) {
    return NextResponse.json({ ok: true, reachable: true });
  }
  return NextResponse.json({
    ok: true,
    reachable: false,
    warning: "We couldn't find that website. Please double-check it.",
    reason: result.reason,
  });
}