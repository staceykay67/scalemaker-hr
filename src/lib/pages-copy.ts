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
    "This is where we share what we are building next for Scalemaker HRis and our services.",
  emptyNote: "More coming soon.",
};

export const faqPage = {
  eyebrow: "Help",
  heading: "Frequently asked questions",
  intro: "Answers to common questions about working with Scalemaker HR.",
  emptyNote: "Have another question?",
  contactLabel: "Contact us",
  contactHref: "/contact",
};

/** Append roadmap items here as they are ready to publish. */
export const comingNextItems: ComingNextItem[] = [];

export const faqItems: FaqItem[] = [
  {
    question: "What size businesses does Scalemaker HR support?",
    answer:
      "We work with growing businesses nationwide. Our typical sweet spot is about 10 to 150 employees. Comprehensive HR Audits can support organizations up to 200 or more employees when scope fits.",
  },
  {
    question: "Do I need an existing HR department?",
    answer:
      "No. Many clients start with the owner, an office manager, or a part-time HR contact. We meet you where you are and build practical systems around your current team.",
  },
  {
    question: "Can Scalemaker HR work with my current HR team?",
    answer:
      "Yes. We often supplement an internal HR contact with executive-level guidance, projects, or extra capacity during growth.",
  },
  {
    question: "What is fractional HR leadership?",
    answer:
      "Fractional HR leadership is experienced HR executive support on a regular, part-time basis. You get strategic direction and hands-on help without hiring a full-time CHRO.",
  },
  {
    question: "Can I purchase HR technology without consulting services?",
    answer:
      "Yes. Scalemaker HRis is available on its own. We configure it with you; there is no immediate self-serve checkout on this website. Consulting is also available without the platform.",
  },
  {
    question: "Can Scalemaker HR help with a specific project?",
    answer:
      "Yes. Engagements can be scoped to a defined project, such as policy foundations, onboarding design, a compliance review, or manager training, without a long-term retainer.",
  },
  {
    question: "Do you support multi-state employers?",
    answer:
      "Yes. We support multi-location and multi-state workforces. State and local rules still require review with your qualified legal counsel.",
  },
  {
    question: "What happens after I complete the Complimentary HR Assessment?",
    answer:
      "You see your six-area scores on screen and receive a 90-day focus outline by email. You can discuss results with us, take next steps on your own, or ask about a deeper HR Audit. There is no obligation.",
  },
  {
    question: "How are consulting engagements structured?",
    answer:
      "We agree on scope in writing before work begins. Shapes include project-based work, periodic advisory support, and fractional HR leadership. We do not publish standard rates on the website.",
  },
  {
    question: "How does Scalemaker HR protect employee information?",
    answer:
      "We use access controls, encryption in transit, and least-privilege permissions for systems we operate. We collect only what we need for the services you request. Details are in our Privacy Policy.",
  },
  {
    question: "Can you work with our existing HR systems?",
    answer:
      "Yes. We work alongside your payroll provider, benefits tools, and spreadsheets. Scalemaker HRis can replace scattered tools when you are ready, but we do not require you to rip everything out on day one.",
  },
];

export const servicesHrProfessionalPrompt = {
  heading: "Considering hiring an HR professional?",
  body: "Whether you need fractional HR leadership, support while recruiting, or experienced guidance for your existing HR team, we can help you establish the right level of HR support for your business.",
};

export const servicesWhoWeHelp = {
  heading: "Who we help",
  body: "Built for businesses that are ready for what comes next.",
  bullets: [
    "Growing businesses, typically from about 10 to 150 employees (our sweet spot, not a hard cap).",
    "Organizations building their first formal HR infrastructure.",
    "Companies that outgrew informal spreadsheets and memory.",
    "Businesses with some HR help that need executive-level leadership or project depth.",
    "Multi-location and multi-state employers.",
    "Larger growing organizations that need strategic or project-based HR support, including audits above 150 employees when scope fits.",
  ],
};

export const servicesDifferentiators = {
  heading: "More than advice. More than software.",
  body: "We combine experienced HR leadership, practical implementation, and Scalemaker HRis technology so practices and systems reinforce each other.",
  graduateLine: "Stay as long as we fit. Graduate when you outgrow us.",
};

export const servicesEngagementShapes = [
  {
    title: "Complimentary HR Assessment",
    body: "About 5 minutes on the website. Instant six-area scores and a 90-day focus outline by email.",
  },
  {
    title: "Project and advisory consulting",
    body: "Defined projects or periodic guidance scoped to what you need now.",
  },
  {
    title: "Comprehensive HR Audit",
    body: "In-depth review of documents, practices, and priorities, with a written roadmap.",
  },
  {
    title: "Fractional HR leadership",
    body: "Regular part-time executive HR support for growing leadership teams.",
  },
  {
    title: "Scalemaker HRis",
    body: "HR platform set up with you. Available with or without consulting.",
  },
];

export const servicesFaqs: FaqItem[] = [
  {
    question: "Can I use Scalemaker HRis without consulting?",
    answer:
      "Yes. Scalemaker HRis is available on its own, and consulting is available without the platform.",
  },
  {
    question: "Do I need the Comprehensive HR Audit?",
    answer:
      "No. The audit is available when you want depth. It is not required for Scalemaker HRis.",
  },
  {
    question: "Are you our lawyers?",
    answer:
      "No. We provide HR consulting and HR technology, not legal advice. Our law-change notes and policy library are starting points for review with your own counsel.",
  },
];