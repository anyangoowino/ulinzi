import type {
  CASE_STATUSES,
  CLOCK_STAGES,
  COMPLAINT_CATEGORIES,
  STAFF_ROLES,
} from "../lib/constants";

export type CaseStatus = (typeof CASE_STATUSES)[number];
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];
export type ClockStage = (typeof CLOCK_STAGES)[number];
export type StaffRole = (typeof STAFF_ROLES)[number];

/** All dates are ISO strings, e.g. "2026-12-06T09:30:00.000Z" */
export type ISODate = string;

export interface Advocate {
  id: string;
  name: string;
  firm?: string;
}

export interface Evidence {
  id: string;
  fileName: string;
  uploadedAt: ISODate;
}

/** One line of the audit trail: who did what, and when. Never edited or deleted. */
export interface AuditEvent {
  id: string;
  at: ISODate;
  actor: string;
  action: string;
  /** true = the complainant may see this on the public tracking page */
  public: boolean;
}

/** Internal notes and records of communication with the complainant. */
export interface CaseNote {
  id: string;
  at: ISODate;
  author: string;
  kind: "note" | "communication";
  text: string;
}

/** What the AI suggested. A human must approve it; the AI never decides the case. */
export interface AiSuggestion {
  category: ComplaintCategory;
  summary: string;
  missingInfo: string[];
  source: "rules";
  /** 0 to 1 */
  confidence: number;
 
  status: "pending" | "approved" | "rejected";
  reviewedBy?: string;
}

export interface ClockState {
  stage: ClockStage;
  stageStartedAt: ISODate;
  /** set while the clock is paused */
  pausedAt?: ISODate;
  pauseReason?: string;
  /** days already spent paused in earlier pauses */
  pausedDays: number;
}

export interface Complaint {
  id: string;
  archivedAt?: ISODate;
  /** public reference, e.g. "ULZ-1042" */
  reference: string;
  /** secret code the complainant needs, together with the reference, to track */
  trackingCode: string;
  title: string;
  narrative: string;
  category: ComplaintCategory;
  advocateId: string;
  complainant: { displayName: string; email: string; phone?: string };
  /** in KES */
  amountInvolved?: number;
  amountRecovered?: number;
  status: CaseStatus;
  /** officer name, or null when unassigned */
  owner: string | null;
  createdAt: ISODate;
  clock: ClockState;
  evidence: Evidence[];
  notes: CaseNote[];
  audit: AuditEvent[];
  ai?: AiSuggestion;
}

/** What the public form sends in. */
export interface NewComplaintInput {
  complainantName: string;
  email: string;
  phone?: string;
  advocateName: string;
  firm?: string;
  category: ComplaintCategory;
  title: string;
  narrative: string;
  amountInvolved?: number;
  fileNames: string[];
}

export interface StaffUser {
  name: string;
  role: StaffRole;
}
