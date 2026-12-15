"use client";

import { useState } from "react";
import { SubmitConsent } from "@/components/submit-consent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CONTACT_INTEREST_OPTIONS, type ContactInterestValue } from "@/lib/contact-interest";
import {
  CONTACT_HELP_MAX,
  CONTACT_HELP_PLACEHOLDER,
} from "@/lib/hris-interest";
import { cn } from "@/lib/utils";

export function ContactForm({ initialTopic = "" }: { initialTopic?: string }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );
  const [error, setError] = useState("");
  const [help, setHelp] = useState("");
  const [interests, setInterests] = useState<ContactInterestValue[]>(
    initialTopic === "hris-pilot" || initialTopic === "hris" ? ["hris"] : []
  );

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (interests.length === 0) {
      setStatus("error");
      setError("Choose at least one option under What are you interested in.");
      return;
    }
    setStatus("sending");
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries());

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, interest: interests }),
      });
      if (!response.ok) {
        throw new Error("Could not send");
      }
      setStatus("sent");
      form.reset();
      setHelp("");
      setInterests([]);
    } catch {
      setStatus("error");
      setError(
        "The message could not be sent. Please email staceykay@scalemakerhr.com directly and we will follow up."
      );
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-xl border bg-white p-6 text-sm leading-relaxed">
        <p className="font-medium text-forest">Thank you. We received your message.</p>
        <p className="mt-2 text-muted-foreground">
          We&apos;ll reply by email. In the meantime, you&apos;re welcome to take the complimentary assessment.
        </p>
        <a
          href="/assessment"
          className="mt-3 inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
        >
          Begin the assessment
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="topic" value={initialTopic} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" name="name" required />
        <Field label="Email" name="email" type="email" required />
      </div>
      <Field label="Company" name="business" />
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-foreground">
          What are you interested in? <span className="sr-only">(required, choose every option that applies)</span>
        </legend>
        <div
          className="flex flex-wrap gap-2"
          role="group"
          aria-describedby="interest-help"
        >
          {CONTACT_INTEREST_OPTIONS.map((option) => {
            const checked = interests.includes(option.value);
            return (
              <label
                key={option.value}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-sm transition-colors",
                  checked
                    ? "border-forest bg-[#e7eee9] font-semibold text-forest shadow-[inset_0_-2px_0_0_#0B422C]"
                    : "border-sage bg-white text-forest hover:border-forest"
                )}
              >
                <input
                  type="checkbox"
                  name="interest"
                  value={option.value}
                  checked={checked}
                  onChange={() => {
                    setInterests((current) =>
                      current.includes(option.value)
                        ? current.filter((item) => item !== option.value)
                        : [...current, option.value]
                    );
                  }}
                  className="size-4 accent-[#0B422C]"
                />
                {option.label}
              </label>
            );
          })}
        </div>
        <p id="interest-help" className="text-xs text-muted-foreground">
          Choose every option that fits. Not sure yet? Pick the closest. We&apos;ll talk it through.
        </p>
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="message">What can we help you with?</Label>
        <Textarea
          id="message"
          name="message"
          value={help}
          maxLength={CONTACT_HELP_MAX}
          onChange={(event) => setHelp(event.target.value.slice(0, CONTACT_HELP_MAX))}
          placeholder={CONTACT_HELP_PLACEHOLDER}
          aria-describedby="help-count"
          className="min-h-32"
        />
        <p id="help-count" className="text-xs text-muted-foreground">
          {help.length}/{CONTACT_HELP_MAX}
        </p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="h-11 px-5 font-semibold" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Send Message"}
      </Button>
      <SubmitConsent />
    </form>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={name}>
        {label}
        {required ? <span className="sr-only"> (required)</span> : null}
      </Label>
      <Input id={name} name={name} type={type} required={required} className="h-11" />
    </div>
  );
}
