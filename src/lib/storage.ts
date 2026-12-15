import type { LikertValue } from "@/lib/assessment-data";
import { emptyMultiCompanyState, type MultiCompanyState } from "@/lib/multi-company-data";
import type { SystemsAnswers } from "@/lib/systems-data";

export const PROGRESS_KEY = "smhr-assessment-progress-v2";
export const RESULTS_KEY = "smhr-assessment-results-v1";

export type AboutPhase =
  | "opening"
  | "profile"
  | "companies"
  | "sharing"
  | "groupProfile"
  | "letsTalk";

export type AssessmentRecord = {
  step: number;
  aboutPhase: AboutPhase;
  multiCompany: MultiCompanyState;
  profile: Record<string, string>;
  likert: Record<string, LikertValue>;
  /** Per-company Likert answers when multi-company path is active (key = company index). */
  likertByCompany: Record<string, Record<string, LikertValue>>;
  risks: string[];
  /** Per-company risk checklist when multi-company path is active. */
  risksByCompany: Record<string, string[]>;
  impact: Record<string, string>;
  contact: {
    firstName: string;
    lastName: string;
    businessName: string;
    email: string;
    phone: string;
    issue: string;
    schedule: string;
  };
  outcomes: string[];
  outcomeOther: string;
  timeline: string;
  interest: string;
  hrisInterest: boolean;
  completedAt: string | null;
  prioritiesSubmittedAt: string | null;
  prioritiesFingerprint: string | null;
  submissionId: string | null;
  systems: SystemsAnswers | null;
  systemsSubmittedAt: string | null;
  systemsFingerprint: string | null;
  systemsDismissed: boolean;
  resultsEmailStatus: "idle" | "sent" | "failed";
  resultsEmailAttempts: number;
};

export const emptyRecord = (): AssessmentRecord => ({
  step: 0,
  aboutPhase: "opening",
  multiCompany: emptyMultiCompanyState(),
  profile: {},
  likert: {},
  likertByCompany: {},
  risks: [],
  risksByCompany: {},
  impact: {},
  contact: {
    firstName: "",
    lastName: "",
    businessName: "",
    email: "",
    phone: "",
    issue: "",
    schedule: "",
  },
  outcomes: [],
  outcomeOther: "",
  timeline: "",
  interest: "",
  hrisInterest: false,
  completedAt: null,
  prioritiesSubmittedAt: null,
  prioritiesFingerprint: null,
  submissionId: null,
  systems: null,
  systemsSubmittedAt: null,
  systemsFingerprint: null,
  systemsDismissed: false,
  resultsEmailStatus: "idle",
  resultsEmailAttempts: 0,
});

function read(key: string): AssessmentRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return { ...emptyRecord(), ...JSON.parse(raw) } as AssessmentRecord;
  } catch {
    return null;
  }
}

export function loadProgress(): AssessmentRecord {
  return read(PROGRESS_KEY) ?? emptyRecord();
}

export function saveProgress(record: AssessmentRecord) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(record));
}

export function clearProgress() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PROGRESS_KEY);
}

export function loadResults(): AssessmentRecord | null {
  return read(RESULTS_KEY);
}

export function saveResults(record: AssessmentRecord) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(RESULTS_KEY, JSON.stringify(record));
}

export function clearResults() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(RESULTS_KEY);
}
