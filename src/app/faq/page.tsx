import type { Metadata } from "next";
import Link from "next/link";
import { faqItems, faqPage } from "@/lib/pages-copy";

export const metadata: Metadata = {
  title: "FAQ",
  description: faqPage.intro,
};

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-medium text-sage">{faqPage.eyebrow}</p>
      <h1 className="mt-2 max-w-3xl font-heading text-3xl font-bold text-forest sm:text-4xl">
        {faqPage.heading}
      </h1>
      <p className="mt-6 max-w-3xl text-base leading-relaxed text-muted-foreground">
        {faqPage.intro}
      </p>

      {faqItems.length === 0 ? (
        <p className="mt-8 max-w-3xl text-base leading-relaxed text-muted-foreground">
          {faqPage.emptyNote}{" "}
          <Link href={faqPage.contactHref} className="text-forest underline-offset-4 hover:underline">
            {faqPage.contactLabel}
          </Link>
        </p>
      ) : (
        <div className="mt-8 max-w-3xl space-y-6">
          {faqItems.map((item) => (
            <div key={item.question}>
              <h2 className="font-heading text-lg font-semibold text-forest">{item.question}</h2>
              <p className="mt-2 text-base leading-relaxed text-muted-foreground">{item.answer}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}