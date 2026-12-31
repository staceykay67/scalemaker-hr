import type { ResendMessage } from "@/lib/resend";
import { sendResendEmail } from "@/lib/resend";

let resendSenderForTests: ((message: ResendMessage) => Promise<{ ok: boolean }>) | null = null;

export function setConsultSendLinkResendForTests(
  sender: ((message: ResendMessage) => Promise<{ ok: boolean }>) | null
) {
  resendSenderForTests = sender;
}

export async function sendConsultCheckoutLinkMail(
  message: ResendMessage
): Promise<{ ok: boolean; skipped?: "missing-key" }> {
  if (resendSenderForTests) {
    return resendSenderForTests(message);
  }
  return sendResendEmail(message);
}