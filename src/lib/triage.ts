import { COMPLAINT_CATEGORIES } from "./constants";
import type { AiSuggestion, ComplaintCategory } from "../types";

/**
 * Rule-based triage: suggests a category, a one-line summary and what is missing.
 * The result always follows the AiSuggestion shape, so a model-backed service
 * can replace this function without any screen changing.
 */

const KEYWORDS: Record<ComplaintCategory, string[]> = {
  "Withholding client funds": [
    "withheld",
    "withholding",
    "not paid",
    "has not paid",
    "remit",
    "refund",
    "my money",
    "proceeds",
  ],
  "Failure to account": [
    "account for",
    "accounting",
    "statement of account",
    "no account",
    "where the money",
  ],
  "Overcharging fees": [
    "overcharg",
    "fees",
    "bill",
    "invoice",
    "charged",
    "excessive",
  ],
  "Neglect of client matter": [
    "neglect",
    "missed court",
    "did not file",
    "abandon",
    "no progress",
    "nothing has been done",
  ],
  "Failure to communicate": [
    "not respond",
    "no response",
    "ignore",
    "does not answer",
    "not updated",
    "no updates",
    "unreachable",
  ],
  "Refusal to release documents": [
    "documents",
    "title deed",
    "file",
    "certificate",
    "release my",
  ],
  "Conflict of interest": [
    "conflict",
    "both sides",
    "other party",
    "represent the",
  ],
  Other: [],
};

const MONEY_CATEGORIES: ComplaintCategory[] = [
  "Withholding client funds",
  "Failure to account",
  "Overcharging fees",
];

export function triage(input: {
  narrative: string;
  declaredCategory: ComplaintCategory;
  fileCount: number;
  amountInvolved?: number;
}): AiSuggestion {
  const text = input.narrative.toLowerCase();

  const scores = COMPLAINT_CATEGORIES.map((category) => ({
    category,
    hits: KEYWORDS[category].filter((keyword) => text.includes(keyword)).length,
  }));

  scores.sort((a, b) => b.hits - a.hits);

  const top = scores[0];

  const category = top && top.hits > 0 ? top.category : input.declaredCategory;

  const totalHits = scores.reduce((sum, item) => sum + item.hits, 0);

  const confidence =
    !top || top.hits === 0
      ? 0.4
      : Math.min(
          0.95,
          0.55 + 0.1 * top.hits + (top.hits / Math.max(totalHits, 1)) * 0.2,
        );

  const missing: string[] = [];

  if (input.fileCount === 0) {
    missing.push("No supporting documents attached");
  }

  if (
    MONEY_CATEGORIES.includes(category) &&
    input.amountInvolved == null &&
    !/\d{3,}/.test(text)
  ) {
    missing.push("Amount of money involved is not stated");
  }

  const hasDate =
    /\b(20\d{2}|19\d{2})\b/.test(text) ||
    /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/.test(text) ||
    /\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(
      text,
    );

  if (!hasDate) {
    missing.push("No date or period mentioned");
  }

  if (input.narrative.trim().length < 120) {
    missing.push("Description is very short");
  }

  if (
    category === "Overcharging fees" &&
    !/(agreement|retainer|receipt|invoice)/i.test(text)
  ) {
    missing.push("No mention of a fee agreement or receipt");
  }

  const firstSentence = input.narrative.trim().split(/(?<=[.!?])\s/)[0] ?? "";

  const summary = firstSentence
    ? firstSentence.length > 180
      ? `${firstSentence.slice(0, 177)}…`
      : firstSentence
    : "No complaint description provided.";

  return {
    category,
    summary,
    missingInfo: missing,
    confidence,
    source: "rules",
    status: "pending",
  };
}
