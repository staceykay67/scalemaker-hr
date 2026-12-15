export type ResendAttachment = {
  filename: string;
  content: string;
  content_type?: string;
};

export type ResendMessage = {
  from: string;
  to: string[];
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  attachments?: ResendAttachment[];
};

export async function sendResendEmail(
  message: ResendMessage,
  fetchImpl: typeof fetch = fetch
): Promise<{ ok: boolean; status: number; error?: string; skipped?: "missing-key" }> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    return { ok: false, status: 0, skipped: "missing-key" };
  }

  const body: Record<string, unknown> = {
    from: message.from,
    to: message.to,
    subject: message.subject,
    html: message.html,
    text: message.text,
  };
  if (message.replyTo) body.reply_to = message.replyTo;
  if (message.attachments?.length) body.attachments = message.attachments;

  const response = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (response.ok) return { ok: true, status: response.status };

  let error = "";
  try {
    const parsed = (await response.json()) as { message?: string };
    if (parsed?.message) error = parsed.message;
  } catch {
    error = "";
  }
  return { ok: false, status: response.status, error };
}
