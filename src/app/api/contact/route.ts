import { NextRequest, NextResponse } from "next/server";
import { isValidEmailFormat } from "@/lib/business-email";
import { readBookingTopic } from "@/lib/booking-topics";
import { readEmployeeBand } from "@/lib/employee-band";
import { buildContactFormspreePayload } from "@/lib/form-payloads";
import { getFormspreeEndpoint, submitToFormspree } from "@/lib/formspree";
import { CONTACT_HELP_MAX } from "@/lib/hris-interest";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const name = String(body?.name ?? "").trim();
    const email = String(body?.email ?? "").trim();
    const message = String(body?.message ?? "").trim();
    const phone = String(body?.phone ?? "").trim();
    const company = String(body?.company ?? body?.business ?? "").trim();
    const topic = readBookingTopic(body?.topic);
    const employeeBand = readEmployeeBand(body?.employeeBand ?? body?.employees);
    const legacyInterest = body?.interest;

    if (!name || !email) {
      return NextResponse.json({ ok: false, error: "Missing required fields." }, { status: 400 });
    }

    if (!isValidEmailFormat(email)) {
      return NextResponse.json({ ok: false, error: "Enter a valid email address." }, { status: 400 });
    }

    if (body?.topic && !topic && !legacyInterest) {
      return NextResponse.json(
        { ok: false, error: "Choose a valid primary area of interest." },
        { status: 400 }
      );
    }

    if (body?.employeeBand && !employeeBand) {
      return NextResponse.json(
        { ok: false, error: "Choose a valid employee count range." },
        { status: 400 }
      );
    }

    if (message.length > CONTACT_HELP_MAX) {
      return NextResponse.json(
        { ok: false, error: "Please keep your note to 300 characters." },
        { status: 400 }
      );
    }

    const endpoint = getFormspreeEndpoint("contact");
    if (!endpoint) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Contact email is not connected yet. Set FORMSPREE_CONTACT_ID or NEXT_PUBLIC_FORMSPREE_CONTACT in the hosting environment.",
        },
        { status: 503 }
      );
    }

    const result = await submitToFormspree(
      endpoint,
      buildContactFormspreePayload({
        name,
        email,
        phone,
        business: company,
        message,
        topic: topic || undefined,
        employeeBand: employeeBand || undefined,
        interest: legacyInterest,
      })
    );

    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error ?? "Could not send the message." },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: "Could not send the message." }, { status: 400 });
  }
}