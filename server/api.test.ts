import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const temporaryDirectory = await mkdtemp(join(tmpdir(), "ulinzi-api-"));
process.env.DATABASE_PATH = join(temporaryDirectory, "test.sqlite");
process.env.FILE_STORAGE_PATH = join(temporaryDirectory, "uploads");
process.env.BOOTSTRAP_ADMIN_EMAIL = "admin@example.test";
process.env.BOOTSTRAP_ADMIN_PASSWORD = "Test-Admin-Password-2026!";
delete process.env.MODEL_API_KEY;

const [{ default: app }, { db }] = await Promise.all([
  import("./app"),
  import("./db"),
]);
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
assert.ok(address && typeof address !== "string");
const baseUrl = `http://127.0.0.1:${address.port}/api`;

function sessionCookie(response: Response): string {
  const cookie = response.headers.get("set-cookie");
  assert.ok(cookie);
  return cookie.split(";")[0];
}

test("API persists complaints, protects tracking data, and enforces roles", async (t) => {
  t.after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    db.close();
    await rm(temporaryDirectory, { recursive: true, force: true });
  });

  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);

  const form = new FormData();
  form.set("complainantName", "Asha Wanjiku");
  form.set("email", "asha@example.test");
  form.set("advocateName", "Amina K. (fictional)");
  form.set("category", "Withholding client funds");
  form.set("title", "Unpaid land sale proceeds");
  form.set(
    "narrative",
    "In October 2026 the advocate received sale money for me and has not paid it over.",
  );
  form.set("consent", "true");
  form.set(
    "files",
    new Blob(["%PDF-1.4 test document"], { type: "application/pdf" }),
    "receipt.pdf",
  );
  const submissionResponse = await fetch(`${baseUrl}/complaints`, {
    method: "POST",
    body: form,
  });
  assert.equal(submissionResponse.status, 201);
  const submission = (await submissionResponse.json()) as {
    reference: string;
    trackingCode: string;
  };
  assert.match(submission.reference, /^ULZ-\d+$/);
  assert.match(submission.trackingCode, /^[A-Z0-9]{3}-[A-Z0-9]{3}$/);

  const trackingResponse = await fetch(`${baseUrl}/track`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      reference: submission.reference,
      code: submission.trackingCode,
    }),
  });
  assert.equal(trackingResponse.status, 200);
  const tracking = (await trackingResponse.json()) as Record<string, unknown>;
  assert.deepEqual(Object.keys(tracking).sort(), [
    "audit",
    "category",
    "createdAt",
    "reference",
    "status",
    "title",
  ]);
  assert.equal(tracking.status, "Received");

  const deniedTracking = await fetch(`${baseUrl}/track`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference: submission.reference, code: "BAD-CODE" }),
  });
  assert.equal(deniedTracking.status, 401);
  assert.deepEqual(await deniedTracking.json(), {
    error: "Invalid reference or tracking code.",
  });

  const anonymousCases = await fetch(`${baseUrl}/complaints`);
  assert.equal(anonymousCases.status, 401);

  const adminLogin = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@example.test",
      password: "Test-Admin-Password-2026!",
    }),
  });
  assert.equal(adminLogin.status, 200);
  const adminCookie = sessionCookie(adminLogin);
  const caseList = await fetch(`${baseUrl}/complaints`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(caseList.status, 200);
  const complaint = ((await caseList.json()) as {
    complaints: Array<{ id: string; narrative: string; evidence: Array<{ id: string }> }>;
  }).complaints[0];
  assert.match(complaint.narrative, /sale money/);
  assert.equal(complaint.evidence.length, 1);

  const updated = await fetch(
    `${baseUrl}/complaints/${complaint.id}/status`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: adminCookie },
      body: JSON.stringify({ status: "Under review" }),
    },
  );
  assert.equal(updated.status, 200);

  const addAuditor = await fetch(`${baseUrl}/staff-users`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: adminCookie },
    body: JSON.stringify({
      email: "auditor@example.test",
      name: "Auditor Example",
      role: "Read-only auditor",
      password: "Test-Auditor-Password-2026!",
    }),
  });
  assert.equal(addAuditor.status, 201);
  const auditorLogin = await fetch(`${baseUrl}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "auditor@example.test",
      password: "Test-Auditor-Password-2026!",
    }),
  });
  const auditorCookie = sessionCookie(auditorLogin);
  const forbiddenEdit = await fetch(
    `${baseUrl}/complaints/${complaint.id}/status`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: auditorCookie },
      body: JSON.stringify({ status: "Closed" }),
    },
  );
  assert.equal(forbiddenEdit.status, 403);
});
