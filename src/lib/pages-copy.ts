export type ComingNextItem = {
  title: string;
  detail: string;
  timing?: string;
};

export type FaqItem = {
  question: string;
  answer: string;
};

export const comingNextPage = {
  eyebrow: "On the roadmap",
  heading: "Coming next",
  intro:
    "This is where we'll share what we're building next for Scalemaker HRis and our services.",
  emptyNote: "More coming soon.",
};

export const faqPage = {
  eyebrow: "Help",
  heading: "Frequently asked questions",
  intro: "Answers to common questions about working with us.",
  emptyNote: "More coming soon. Have a question now?",
  contactLabel: "Contact us",
  contactHref: "/contact",
};

/** Append roadmap items here as they are ready to publish. */
export const comingNextItems: ComingNextItem[] = [];

/** Append site-wide FAQ pairs here as they are ready to publish. */
export const faqItems: FaqItem[] = [];