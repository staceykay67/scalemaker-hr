import { NextRequest, NextResponse } from "next/server";
import {
  CONSULTANT_HOST_COOKIE,
  consultantHostCookieOptions,
  consultantHostTokenConfigured,
  issueConsultantHostCookieValue,
  validateConsultantHostToken,
} from "@/lib/consultant-host-session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Establishes the signed httpOnly host cookie from a bookmark token, then strips it from the URL. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("host")?.trim() ?? "";
  const resume = request.nextUrl.searchParams.get("resume")?.trim();
  const landing = new URL("/assessment", request.url);
  if (resume) landing.searchParams.set("resume", resume);
  const response = NextResponse.redirect(landing, 303);

  if (token && consultantHostTokenConfigured() && validateConsultantHostToken(token)) {
    response.cookies.set(
      CONSULTANT_HOST_COOKIE,
      issueConsultantHostCookieValue(),
      consultantHostCookieOptions()
    );
  }

  return response;
}