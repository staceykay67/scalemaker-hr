export const STEADY_PARTNER =
  "We work with established small businesses that want a steady HR partner for years, and with growing ones we help scale and then hand off when their needs outgrow our focus. Either way, the goal is the same: people systems that work without depending on us.";

export const GRADUATE_LINE = "Stay as long as we fit. Graduate when you outgrow us.";

export const HRIS_EARLY_ACCESS = "Now in early access.";

export const AUDIENCE_PHRASE =
  "growing businesses, typically from about 10 to 150 employees";

export const TEAM_LOCATION = "Our team is based in Arizona and Utah.";

export const ONE_TEAM_BAND = {
  heading: "Consulting, Scalemaker HRis, or both.",
  body: "Choose the support that fits. Each one works on its own, and they work well together.",
  linkLabel: "Compare the options",
  linkHref: "/services",
};

export const ABOUT_HRIS_PARAGRAPH =
  "We also built Scalemaker HRis, an HR platform designed for growing businesses. Clients can choose our consulting, the platform, or both. Either way, we bring your people processes and technology together around how your business actually operates.";

export const ABOUT_LOCATION =
  "Scalemaker HR LLC is an Arizona company. Our team is based in Arizona and Utah and serves growing businesses nationwide, providing experienced HR leadership and practical people systems through a remote-first model.";

export const APPROACH_HRIS_STEP = "Scalemaker HRis set up and run with you.";

export const HRIS_RESULTS_LINE =
  "Scalemaker HRis is our HR platform for growing businesses. Use it on its own or alongside our consulting. If your current tools work, we will help you keep them.";

export const hrisHero = {
  eyebrow: "Scalemaker HRis",
  headline: "HR technology built around how businesses actually work.",
  subhead:
    "Scalemaker HRis brings records, time, hiring, onboarding, compliance tracking, and employee self-service into one place. We set it up with you so it matches how your company actually works.",
  primaryCta: "Watch the Scalemaker HRis Demo",
  earlyAccess: HRIS_EARLY_ACCESS,
  secondaryCta: "Take the Complimentary HR Assessment",
};

export const hrisTwiceAYear = {
  heading: "Built for the person who uses it twice a year",
  paragraphs: [
    "Most HR software is built for the administrator who uses it twice a day. Scalemaker HRis is built for the employee who uses it twice a year.",
    "Plain words, clear next steps, and no hunting through menus. When someone needs to request time off, update an address, or sign a form, it is in front of them.",
  ],
};

export const hrisOneTeam = {
  heading: "Use it on its own, or with our consulting",
  paragraphs: [
    "Most growing companies do not have a technology problem. They have a scattered problem. Payroll is in one place, hiring in another, and records are split across tools and folders.",
    "Scalemaker HRis brings it together. Use it on its own, or add Scalemaker HR consulting when you want help deciding how your company should run.",
  ],
  points: [
    {
      title: "We set it up with you.",
      body: "Your structure, locations, roles, and records, configured the way your company actually works.",
    },
    {
      title: "It runs the same way every time.",
      body: "The steps you set up repeat the same way as you add people and locations.",
    },
    {
      title: "You stay in control.",
      body: `${GRADUATE_LINE} Your data is yours to export anytime.`,
    },
  ],
};

export type HrisFeature = {
  title: string;
  body: string;
  image?: { src: string; alt: string };
};

export const hrisFeaturesHeading = "What you can do in Scalemaker HRis today";

export const hrisFeatures: HrisFeature[] = [
  {
    title: "Recruiting and applicant tracking",
    body: "Post jobs, track candidates through your pipeline, and move accepted offers into onboarding. Background checks through Checkr use your own Checkr account after a conditional offer.",
    image: {
      src: "/images/hris/13-applicant-pipeline.png",
      alt: "Applicant pipeline in Scalemaker HRis",
    },
  },
  {
    title: "Interview management",
    body: "Structured interview scorecards, feedback, and hiring team visibility so decisions are consistent and documented.",
    image: {
      src: "/images/hris/16-scorecard-detail.png",
      alt: "Interview scorecard in Scalemaker HRis",
    },
  },
  {
    title: "Hiring and onboarding",
    body: "Configurable templates, e-signatures, document collection, compliance due dates, I-9 Section 1 assist with Supplement A, state new-hire report files, federal W-4 drafts, and CSV payroll exports for new hires.",
    image: {
      src: "/images/hris/19-automated-onboarding-checklist.png",
      alt: "Onboarding checklist in Scalemaker HRis",
    },
  },
  {
    title: "Employee records",
    body: "A central employee file, org chart, company directory, license and certification tracking with 30-day expiry alerts, benefits portal links, named-carrier CSV export templates, exits, and COBRA status tracking.",
    image: {
      src: "/images/hris/06-employee-profile-harper.png",
      alt: "Employee profile in Scalemaker HRis",
    },
  },
  {
    title: "Employee self-service",
    body: "Employees update personal details, complete tasks, and access company resources from desktop or mobile.",
    image: {
      src: "/images/hris/23-mobile-my-desk-home.png",
      alt: "Employee self-service home screen on mobile in Scalemaker HRis",
    },
  },
  {
    title: "Manager tools",
    body: "Approvals, team visibility, onboarding and offboarding tasks, and day-to-day people management in one place.",
    image: {
      src: "/images/hris/04-company-directory-jordan.png",
      alt: "Company directory in Scalemaker HRis",
    },
  },
  {
    title: "Time Keeping",
    body: "Web and phone timeclock, geofencing, shift scheduling, overtime tracking, and manager review of timecards.",
    image: {
      src: "/images/hris/31-timeclock-punches-geofencing.png",
      alt: "Timeclock with geofencing in Scalemaker HRis",
    },
  },
  {
    title: "Performance management",
    body: "Goals, reviews, and documented performance conversations that managers can run consistently.",
  },
  {
    title: "Employee surveys",
    body: "Company surveys with appropriate anonymity rules for small teams.",
  },
  {
    title: "HR workflows and documentation",
    body: "Handbooks, acknowledgements, messages, and repeatable HR workflows your team can run without reinventing steps.",
  },
  {
    title: "Compliance tracking, dashboards, and exports",
    body: "Dashboards and exports that help you monitor HR data, due dates, and standard reporting needs. Scalemaker HRis helps strengthen HR compliance practices; it does not replace legal counsel or guarantee compliance.",
    image: {
      src: "/images/hris/01-admin-dashboard-full.png",
      alt: "Admin dashboard in Scalemaker HRis",
    },
  },
];

export const BASIC_TIER_BODY =
  "Basic comes with a 90-day no charge trial, for up to 150 employees. It covers everyday people, time, and pay records for a small team. That includes your roster with pay and job history, up to 5 open jobs, org chart, directory, company setup and roles, the employee home called My Desk, time clock and PTO, core shift scheduling, announcements, standard exports, payroll CSV export, and handbook and I-9 reminders. Document storage is on paid plans.";

export const hrisModes = {
  heading: "Two ways to run it: Basic and Lite",
  modes: [
    {
      title: "Basic.",
      body: BASIC_TIER_BODY,
    },
    {
      title: "Lite.",
      body: "Lite is everything in Basic, plus a full hiring pipeline, documents, and people tools for a growing team. That includes typed-name offers, document storage and Employee Resources, typed-name handbook sign-off, Ask HR, performance tools, compliance-oriented exports, and a benefits tab for plan names.",
    },
  ],
  closing: "Talk with us about which plan fits. We set up Scalemaker HRis with you; there is no immediate self-serve checkout on the website.",
};

export const hrisLawChangeNotes = {
  heading: "Law-change notes, for HRis clients too",
  body: "Every Scalemaker HRis client receives our law-change awareness notes, including clients who do not use our consulting. We watch for enacted employment-law changes and send awareness notes for you to review with your own counsel. You also get our library of generic federal-baseline policies, used as a starting point and updated when we identify relevant federal changes. These are not a substitute for legal advice; your counsel should review them for your state and situation.",
};

export const hrisAudience = {
  heading: "Who it is for",
  paragraphs: [
    "U.S. growing businesses that are running HR on spreadsheets, paper, and memory, and are ready for one place to run it right.",
    `Our sweet spot is typically about 10 to 150 employees. If you are well past that size or operate in several countries, a larger platform may be a better fit, and we will tell you so.`,
  ],
};

export const hrisWalkthrough = {
  heading: "See it for yourself",
  body: "Watch a walkthrough on a sample company to see how records, time, hiring, onboarding, and compliance tracking fit together.",
  earlyAccess: HRIS_EARLY_ACCESS,
  note: "Not sure you need a platform yet? Start with the complimentary HR Assessment. We will tell you if Scalemaker HRis fits, and if it does not.",
};

export const CERT_FOOTNOTE =
  "PHR® and SPHR® are marks of HR Certification Institute (HRCI). SHRM-CP® and SHRM-SCP® are marks of SHRM. Scalemaker HR is not affiliated with or endorsed by HRCI or SHRM.";

export const hrisFaqs = [
  {
    question: "Can I use Scalemaker HRis without consulting?",
    answer:
      "Yes. Scalemaker HRis is available on its own, and our consulting is available without the platform. We set up the platform with you; there is no immediate self-serve checkout on this website.",
  },
  {
    question: "Do I need an HR person to use it?",
    answer:
      "No. We set it up with you. It is designed for owners and office managers who wear the HR hat.",
  },
  {
    question: "Does it replace my payroll provider?",
    answer:
      "No. Scalemaker HRis does not run payroll. You export hours, pay changes, and new hires to CSV files for your payroll provider.",
  },
  {
    question: "What if I want HR guidance, too?",
    answer:
      "Add Scalemaker HR consulting. When you add consulting, your HR professional holds HRCI or SHRM certification.*",
  },
  {
    question: "Do HRis-only clients get law-change notes?",
    answer:
      "Yes. Every client receives law-change awareness notes to review with their own counsel. They are a starting point, not legal advice.",
  },
  {
    question: "Can I leave?",
    answer:
      "Yes. Stay as long as we fit, and graduate when you outgrow us. You can export your data whenever you need to.",
  },
];

export const hrisResultsBlock = {
  line: HRIS_RESULTS_LINE,
  linkLabel: "Learn about Scalemaker HRis",
  linkHref: "/hris",
};

export function hrisCopyText(): string {
  return JSON.stringify({
    hrisHero,
    hrisTwiceAYear,
    hrisOneTeam,
    hrisFeaturesHeading,
    hrisFeatures,
    hrisModes,
    hrisAudience,
    hrisWalkthrough,
    hrisFaqs,
    hrisResultsBlock,
    STEADY_PARTNER,
    GRADUATE_LINE,
    AUDIENCE_PHRASE,
    ONE_TEAM_BAND,
    ABOUT_HRIS_PARAGRAPH,
    ABOUT_LOCATION,
    APPROACH_HRIS_STEP,
    HRIS_RESULTS_LINE,
  });
}