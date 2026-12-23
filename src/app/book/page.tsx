import type { Metadata } from "next";
import Link from "next/link";
import { BookForm } from "@/components/book-form";
import { ContactDetails } from "@/components/contact-details";
import { bookingTopicFromSearchParam } from "@/lib/booking-topics";

export const metadata: Metadata = {
  title: "Book a call",
  description:
    "Book a consultation or Scalemaker HRis demo. Verify your work email before we add the call to the calendar.",
};

export default async function BookPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const params = await searchParams;
  const initialTopic = bookingTopicFromSearchParam(params.topic);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-medium text-sage">Schedule</p>
      <h1 className="mt-2 font-heading text-3xl font-bold text-forest sm:text-4xl">
        Book a consultation or demo
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
        Pick a time that works for you. We verify your work email before anything is added to the
        calendar so automated bots cannot block real clients.
      </p>
      <p className="mt-3 text-sm text-muted-foreground">
        Prefer a written message?{" "}
        <Link href="/contact" className="font-semibold text-forest underline-offset-4 hover:underline">
          Use the contact form
        </Link>
        .
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <BookForm key={initialTopic || "blank"} initialTopic={initialTopic} />
        <ContactDetails
          className="space-y-3 text-sm leading-relaxed text-muted-foreground"
          headingClassName="font-medium text-foreground"
          linkClassName="text-forest underline-offset-4 hover:underline"
        />
      </div>
    </div>
  );
}