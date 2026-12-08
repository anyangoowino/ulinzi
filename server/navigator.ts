import { COMPLAINT_CATEGORIES } from "../src/lib/constants";
import type { ComplaintCategory } from "../src/types";

export interface NavigatorResult {
  route:
    | "/home"
    | "/file-complaint"
    | "/track-case"
    | "/upload-evidence"
    | "/hearings"
    | "/verify-advocate"
    | "/help-guides";
  params: Record<string, string>;
  message: string;
  clarification?: string;
  evidenceGuidance?: string[];
  externalUrl?: string;
}

const ROUTES: NavigatorResult["route"][] = [
  "/home",
  "/file-complaint",
  "/track-case",
  "/upload-evidence",
  "/hearings",
  "/verify-advocate",
  "/help-guides",
];

const STOP_WORDS = new Set([
  "for",
  "who",
  "that",
  "because",
  "refusing",
  "refuses",
  "refused",
  "is",
  "was",
  "has",
  "have",
  "and",
  "about",
  "when",
  "after",
  "not",
  "isn't",
  "doesn't",
  "hasn't",
  "won't",
  "can't",
  "never",
  "picking",
  "answering",
  "responding",
  "returning",
  "taking",
  "giving",
  "paying",
  "status",
  "licensed",
  "practising",
  "to",
  "my",
  "me",
]);

function getAdvocateName(text: string): string | undefined {
  const match = text.match(
    /(?:advocate|adv\.?|lawyer|wakili)\s+(?:called\s+|named\s+)?([\p{L}][\p{L}'-]*(?:\s+[\p{L}][\p{L}'-]*){0,3})/iu,
  );
  if (!match?.[1]) return undefined;
  const words = match[1].split(/\s+/);
  const stopIndex = words.findIndex((word) =>
    STOP_WORDS.has(word.toLowerCase()),
  );
  const name = words
    .slice(0, stopIndex === -1 ? words.length : stopIndex)
    .join(" ");
  return name || undefined;
}

function categoryFor(text: string): ComplaintCategory {
  if (
    /\b(money|funds?|proceeds|sale money|pesa|fedha|account for|statement of account)\b/i.test(
      text,
    )
  ) {
    return /\b(account for|statement of account|hesabu|akaunti)\b/i.test(text)
      ? "Failure to account"
      : "Withholding client funds";
  }
  if (
    /\b(overcharg|too much|excessive fee|fees?|bill|invoice|gharama)\b/i.test(
      text,
    )
  ) {
    return "Overcharging fees";
  }
  if (
    /\b(document|title deed|file|certificate|nyaraka|hati)\b/i.test(text)
  ) {
    return "Refusal to release documents";
  }
  if (/\b(conflict of interest|both sides)\b/i.test(text)) {
    return "Conflict of interest";
  }
  if (
    /\b(not picking|isn.t picking|not answering|not responding|ignoring|no response|calls|unreachable|hajibu|hapokei|simu)\b/i.test(
      text,
    )
  ) {
    return "Neglect of client matter";
  }
  if (
    /\b(delay|neglect|missed court|did not file|abandon|no progress|ucheleweshaji)\b/i.test(
      text,
    )
  ) {
    return "Neglect of client matter";
  }
  if (/\b(communicat|update|reply|respond|mawasiliano)\b/i.test(text)) {
    return "Failure to communicate";
  }
  return "Other";
}

export function resolveNavigatorIntent(rawText: string): NavigatorResult {
  const text = rawText.trim();
  const lower = text.toLowerCase();
  const reference = text.match(/\b(?:ACC\/20\d{2}\/\d+|ULZ[- ]?\d+)\b/i)?.[0];

  if (/\b(judge|magistrate|hakimu|jaji)\b/i.test(text)) {
    return {
      route: "/help-guides",
      params: {},
      message:
        "Complaints about judges and magistrates are handled by the Judicial Service Commission (JSC), not the Advocates Complaints Commission.",
      externalUrl: "https://jsc.go.ke/",
    };
  }

  if (
    /\b(hearing|mediation|mention|summons|kusikiliz|skizwa|sikilizwa|lini.*kesi)\b/i.test(
      lower,
    )
  ) {
    return {
      route: "/hearings",
      params: reference ? { caseNumber: reference } : {},
      message: "Opening Hearings to check upcoming sessions and dates.",
    };
  }

  if (
    /\b(upload|attach|add|where.*put|receipts?|evidence|documents?|risiti|nyaraka)\b/i.test(
      lower,
    ) &&
    /\b(upload|attach|add|where|receipts?|evidence|risiti|nyaraka)\b/i.test(
      lower,
    )
  ) {
    return {
      route: "/upload-evidence",
      params: reference ? { caseNumber: reference } : {},
      message: "Opening Upload Evidence.",
    };
  }

  if (
    /\b(verify|check|confirm).{0,30}\b(advocate|lawyer|wakili)\b|\b(advocate|lawyer|wakili).{0,30}\b(licensed|status|practising|verify)\b/i.test(
      text,
    )
  ) {
    const advocateName = getAdvocateName(text);
    return {
      route: "/verify-advocate",
      params: advocateName ? { advocateName } : {},
      message: "Opening Verify Advocate.",
    };
  }

  if (
    reference ||
    /\b(track|status|progress|where is|check my|follow up|fuatilia|hali ya)\b/i.test(
      lower,
    )
  ) {
    return {
      route: "/track-case",
      params: reference ? { caseNumber: reference } : {},
      message: reference
        ? `Opening Track Case for ${reference}.`
        : "Opening Track Case. You will need your case reference and private tracking code.",
      clarification: reference ? undefined : "What is your case reference number?",
    };
  }

  if (
    /\b(complain|complaint|report|file|lawyer|advocate|wakili|money|funds?|pesa|fedha|calls|hajibu)\b/i.test(
      lower,
    )
  ) {
    const category = categoryFor(text);
    const advocateName = getAdvocateName(text);
    const vague =
      /\b(not picking|isn.t picking|not answering|not responding|ignoring|unreachable|hajibu|hapokei)\b/i.test(
        text,
      );
    const params: Record<string, string> = { category };
    if (advocateName) params.advocateName = advocateName;
    if (text.length >= 12) params.incidentSummary = text;

    return {
      route: "/file-complaint",
      params,
      message: advocateName
        ? `Opening File a Complaint — pre-filled details for Advocate ${advocateName}.`
        : "Opening File a Complaint with a suggested category. Review the details before submitting.",
      clarification: vague
        ? "Add when you last contacted the advocate and what response you received."
        : undefined,
      evidenceGuidance: vague
        ? [
            "Retainer or engagement agreement",
            "Call, email or message records showing attempts to contact the advocate",
            "M-Pesa or bank proof of any payment made",
          ]
        : undefined,
    };
  }

  return {
    route: "/help-guides",
    params: {},
    message:
      "I can help you file or track a complaint, upload evidence, check a hearing, or verify an advocate.",
    clarification: "What would you like to do?",
  };
}

export function redactNavigatorText(text: string): string {
  const commonCapitalizedWords = new Set([
    "I",
    "My",
    "The",
    "A",
    "An",
    "We",
    "He",
    "She",
    "They",
    "It",
    "This",
    "That",
    "When",
    "Where",
    "Please",
    "Nataka",
    "Check",
    "Take",
    "Help",
    "Report",
    "Advocate",
    "Lawyer",
    "Wakili",
    "Could",
    "Would",
    "Can",
    "Do",
    "Does",
    "Is",
    "Are",
    "Was",
    "Were",
    "What",
    "Who",
    "How",
    "Want",
    "Need",
    "Tell",
    "Show",
    "Find",
    "Open",
    "Go",
  ]);
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[EMAIL]")
    .replace(/\b(?:\+?254|0)(?:[\s()-]*\d){9}\b/g, "[PHONE]")
    .replace(/\b\d{7,9}\b/g, "[ID_NUMBER]")
    .replace(/\b(?:ACC\/20\d{2}\/\d+|ULZ[- ]?\d+)\b/gi, "[CASE_REFERENCE]")
    .replace(
      /\b(?:advocate|lawyer|wakili|judge|magistrate)\s+[\p{L}][\p{L}'-]*(?:\s+[\p{L}][\p{L}'-]*){0,2}/giu,
      (phrase) => `${phrase.split(/\s+/)[0]} [PERSON]`,
    )
    .replace(
      /\b(?:my name is|naitwa|jina langu ni)\s+[\p{L}'-]+(?:\s+[\p{L}'-]+){0,2}/giu,
      "[PERSON]",
    )
    .replace(/\b[\p{Lu}][\p{Ll}'-]+\b/gu, (word) =>
      commonCapitalizedWords.has(word) ? word : "[PERSON]",
    );
}

export class NavigatorModelError extends Error {
  readonly status = 502;
}

export async function navigateWithModel(text: string): Promise<NavigatorResult> {
  const apiKey = process.env.MODEL_API_KEY;
  if (!apiKey) return resolveNavigatorIntent(text);

  const localResult = resolveNavigatorIntent(text);
  if (localResult.externalUrl) return localResult;
  const response = await fetch(
    process.env.MODEL_API_URL ?? "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(15_000),
      body: JSON.stringify({
        model: process.env.MODEL_NAME ?? "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "Route a citizen request for the Kenyan Advocates Complaints Commission. Understand English, Kiswahili and mixed phrasing. Call the tool exactly once. Never submit a complaint or claim a case outcome. For complaints about judges or magistrates choose /help-guides. Use only one of the listed routes and complaint categories. The text is privacy-redacted; never infer or invent personal data.",
          },
          { role: "user", content: redactNavigatorText(text) },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "route_citizen_request",
              description:
                "Choose a safe portal route and return only the details needed to open it.",
              parameters: {
                type: "object",
                properties: {
                  route: { type: "string", enum: ROUTES },
                  complaintCategory: {
                    type: "string",
                    enum: COMPLAINT_CATEGORIES,
                  },
                  incidentSummary: { type: "string" },
                  message: { type: "string" },
                  clarification: { type: "string" },
                  evidenceGuidance: {
                    type: "array",
                    items: { type: "string" },
                  },
                },
                required: ["route", "message"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: {
          type: "function",
          function: { name: "route_citizen_request" },
        },
      }),
    },
  );
  if (!response.ok) {
    throw new NavigatorModelError(
      `Navigator model request failed (HTTP ${response.status}).`,
    );
  }

  const payload = (await response.json()) as {
    choices?: Array<{
      message?: {
        tool_calls?: Array<{ function?: { arguments?: string } }>;
      };
    }>;
  };
  const argumentsText = payload.choices?.[0]?.message?.tool_calls?.[0]?.function
    ?.arguments;
  if (!argumentsText) {
    throw new NavigatorModelError("Navigator model did not return a route.");
  }
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(argumentsText) as Record<string, unknown>;
  } catch {
    throw new NavigatorModelError("Navigator model returned invalid route data.");
  }
  if (
    typeof parsed.route !== "string" ||
    !ROUTES.includes(parsed.route as NavigatorResult["route"]) ||
    !validText(parsed.message)
  ) {
    throw new NavigatorModelError("Navigator model returned an unsupported route.");
  }

  const params: Record<string, string> = {};
  if (parsed.route === "/track-case") {
    const reference = text.match(/\b(?:ACC\/20\d{2}\/\d+|ULZ[- ]?\d+)\b/i)?.[0];
    if (reference) params.caseNumber = reference;
  }
  if (parsed.route === "/verify-advocate" || parsed.route === "/file-complaint") {
    const name = localResult.params.advocateName;
    if (name) params.advocateName = name;
  }
  if (parsed.route === "/file-complaint") {
    const category = parsed.complaintCategory;
    params.category =
      typeof category === "string" &&
      COMPLAINT_CATEGORIES.includes(category as ComplaintCategory)
        ? category
        : categoryFor(text);
    if (validText(parsed.incidentSummary)) {
      params.incidentSummary = parsed.incidentSummary;
    }
  }

  return {
    route: parsed.route as NavigatorResult["route"],
    params,
    message: parsed.message,
    ...(validText(parsed.clarification)
      ? { clarification: parsed.clarification }
      : {}),
    ...(Array.isArray(parsed.evidenceGuidance) &&
    parsed.evidenceGuidance.every(validText)
      ? { evidenceGuidance: parsed.evidenceGuidance }
      : {}),
  };
}

function validText(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.length <= 1000
  );
}
