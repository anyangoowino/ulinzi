import assert from "node:assert/strict";
import test from "node:test";
import {
  redactNavigatorText,
  resolveNavigatorIntent,
} from "./navigator";

test("routes a money complaint and extracts the advocate", () => {
  const result = resolveNavigatorIntent(
    "I want to report Advocate Kamau for refusing to give me my land sale money",
  );
  assert.equal(result.route, "/file-complaint");
  assert.equal(result.params.advocateName, "Kamau");
  assert.equal(result.params.category, "Withholding client funds");
});

test("routes complaint status using its reference", () => {
  const result = resolveNavigatorIntent("Check status of my complaint ACC/2026/104");
  assert.equal(result.route, "/track-case");
  assert.equal(result.params.caseNumber, "ACC/2026/104");
});

test("recognizes evidence uploads and Swahili hearing requests", () => {
  assert.equal(
    resolveNavigatorIntent("Take me to where I upload receipts").route,
    "/upload-evidence",
  );
  assert.equal(
    resolveNavigatorIntent("Nataka kujua lini kesi yangu itaskizwa").route,
    "/hearings",
  );
});

test("triages vague contact complaints and redirects out-of-mandate reports", () => {
  const vague = resolveNavigatorIntent("My lawyer isn't picking my calls");
  assert.equal(vague.route, "/file-complaint");
  assert.equal(vague.params.category, "Neglect of client matter");
  assert.equal(vague.params.advocateName, undefined);
  assert.ok(vague.evidenceGuidance?.length);

  const judge = resolveNavigatorIntent("I want to report a magistrate");
  assert.equal(judge.route, "/help-guides");
  assert.equal(judge.externalUrl, "https://jsc.go.ke/");
});

test("redacts names, contact details, identity numbers and case references", () => {
  const redacted = redactNavigatorText(
    "Advocate Kamau called Asha Wanjiku on 0712345678, ID 12345678, about ACC/2026/104.",
  );
  for (const privateValue of [
    "Kamau",
    "Asha",
    "Wanjiku",
    "0712345678",
    "12345678",
    "ACC/2026/104",
  ]) {
    assert.equal(redacted.includes(privateValue), false);
  }
});
