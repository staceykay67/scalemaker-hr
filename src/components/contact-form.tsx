"use client";

import { useState } from "react";
import Link from "next/link";
import { SubmitConsent } from "@/components/submit-consent";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { trackSiteEvent } from "@/lib/analytics";
import {
  BOOKING_TOPIC_OPTIONS,
  bookingTopicLabel,
  type BookingTopic,
} from "@/lib/booking-topics";
import { EMPLOYEE_BAND_OPTIONS } from "@/lib/employee-band";
import { CONTACT_HELP_MAX, CONTACT_HELP_PLACEHOLDER } from "@/lib/hris-interest";

export function ContactForm({ initialTopic = "" }: { initialTopic?: BookingTopic | "" }) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [employeeBand, setEmployeeBand] = useState("");
  const [topic, setTopic] = useState<BookingTopic | "">(initialTopic);
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!topic) {
      setStatus("error");
      setError("Choose a primary area of interest.");
      return;
    }
    if (!employeeBand) {
      setStatus("error");
      setError("Choose an employee count range.");
      return;
    }
    setStatus("sending");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          company,
          email,
          employeeBand,
          topic,
          message,
        }),
      });
      const body = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !body.ok) {
        throw new Error(body.error || "Could not send");
      }
      trackSiteEvent({
        name: "contact_submit",
        data: { topic, employeeBand },
      });
      setStatus("sent");
      setName("");
      setCompany("");
      setEmail("");
      setMessage("");
      setEmployeeBand("");
      setTopic(initialTopic);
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
          We&apos;ll reply by email, usually within one business day. If you would rather pick a time now,
          you can{" "}
          <Link href="/book" className="font-semibold text-forest underline-offset-4 hover:underline">
            book a call
          </Link>
          .
        </p>
        <a
          href="/assessment"
          className="mt-3 inline-flex text-sm font-semibold text-forest underline-offset-4 hover:underline"
        >
          Begin the complimentary assessment
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="contact-name">
          <Input
            id="contact-name"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            className="h-11"
            autoComplete="name"
          />
        </Field>
        <Field label="Business email" htmlFor="contact-email">
          <Input
            id="contact-email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className="h-11"
            autoComplete="work email"
          />
        </Field>
      </div>
      <Field label="Company" htmlFor="contact-company">
        <Input
          id="contact-company"
          name="company"
          value={company}
          onChange={(event) => setCompany(event.target.value)}
          className="h-11"
          autoComplete="organization"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Employee count" htmlFor="contact-employees">
          <Select
            value={employeeBand || null}
            onValueChange={(value) => setEmployeeBand(value ?? "")}
            required
          >
            <SelectTrigger id="contact-employees" className="h-11 w-full">
              <SelectValue placeholder="Choose a range">{employeeBand || null}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {EMPLOYEE_BAND_OPTIONS.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Primary area of interest" htmlFor="contact-topic">
          <Select
            value={topic || null}
            onValueChange={(value) => setTopic((value as BookingTopic) ?? "")}
            required
          >
            <SelectTrigger id="contact-topic" className="h-11 w-full">
              <SelectValue placeholder="Choose one">
                {topic ? bookingTopicLabel(topic) : null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {BOOKING_TOPIC_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Optional message" htmlFor="contact-message">
        <Textarea
          id="contact-message"
          name="message"
          value={message}
          maxLength={CONTACT_HELP_MAX}
          onChange={(event) => setMessage(event.target.value.slice(0, CONTACT_HELP_MAX))}
          placeholder={CONTACT_HELP_PLACEHOLDER}
          aria-describedby="contact-help-count"
          className="min-h-32"
        />
        <p id="contact-help-count" className="text-xs text-muted-foreground">
          {message.length}/{CONTACT_HELP_MAX}
        </p>
      </Field>
      <p className="text-sm leading-relaxed text-muted-foreground">
        What happens next: we read your note and reply by email. No mailing lists and no automated
        drip sequences.
      </p>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" className="h-11 px-5 font-semibold" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Send message"}
      </Button>
      <SubmitConsent />
    </form>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}