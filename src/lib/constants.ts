// One place for every fixed list. The backend should use the same values.

export const CASE_STATUSES = [
  "Received",
  "Under review",
  "Awaiting information",
  "Under investigation",
  "Referred for dispute resolution",
  "Referred to Disciplinary Committee",
  "Closed",
] as const;

export const COMPLAINT_CATEGORIES = [
  "Withholding client funds",
  "Failure to account",
  "Overcharging fees",
  "Neglect of client matter",
  "Failure to communicate",
  "Refusal to release documents",
  "Conflict of interest",
  "Other",
] as const;

export const CLOCK_STAGES = [
  "Opening",
  "Preliminary inquiry",
  "Referral",
] as const;

// Target days per stage. PLACEHOLDER values from early research:
// verify against the ACC service charter before presenting them as official.
export const CLOCK_TARGET_DAYS: Record<(typeof CLOCK_STAGES)[number], number> =
  {
    Opening: 7,
    "Preliminary inquiry": 30,
    Referral: 90,
  };

export const STAFF_ROLES = [
  "Review officer",
  "Supervisor",
  "Administrator",
  "Read-only auditor",
] as const;

export const OFFICERS = [
  "Officer Kamau",
  "Officer Achieng",
  "Officer Wekesa",
] as const;

/** What the complainant is told for each status on the tracking page. */
export const STATUS_HINTS: Record<(typeof CASE_STATUSES)[number], string> = {
  Received:
    "Your complaint has been received and is waiting to be reviewed by an officer.",
  "Under review":
    "An officer is checking your complaint and the documents you attached.",
  "Awaiting information":
    "The Commission needs more information from you. Please respond as soon as you can.",
  "Under investigation":
    "Your complaint is being investigated. This can take several weeks.",
  "Referred for dispute resolution":
    "Your complaint has been referred for in-house dispute resolution between the parties.",
  "Referred to Disciplinary Committee":
    "Your complaint has been referred to the Disciplinary Committee for a hearing.",
  Closed:
    "Your complaint has been closed. Contact the Commission if you have questions about the outcome.",
};
