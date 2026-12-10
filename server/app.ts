import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, unlink } from "node:fs/promises";
import { extname, resolve } from "node:path";
import cors from "cors";
import express, {
  type ErrorRequestHandler,
  type Request,
  type Response,
} from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import multer from "multer";
import { findAdvocate } from "../src/lib/match";
import { triage } from "../src/lib/triage";
import {
  CASE_STATUSES,
  CLOCK_STAGES,
  COMPLAINT_CATEGORIES,
  STAFF_ROLES,
} from "../src/lib/constants";
import type { Advocate, ComplaintCategory, StaffRole } from "../src/types";
import {
  authenticate,
  login,
  logout,
  requireAdministrator,
  requireEditor,
  requireStaff,
  requireSupervisor,
} from "./auth";
import { db } from "./db";
import {
  navigateWithModel,
  NavigatorModelError,
} from "./navigator";

const app = express();
const fileDirectory = resolve(
  process.env.FILE_STORAGE_PATH ?? "private-uploads",
);
await mkdir(fileDirectory, { recursive: true });

app.disable("x-powered-by");
app.set("trust proxy", process.env.TRUST_PROXY === "true" ? 1 : false);
app.use(helmet());
app.use(
  cors({
    origin: (process.env.API_CORS_ORIGINS ??
      "http://localhost:5173,http://127.0.0.1:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(authenticate);

const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});
const trackingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const trackingAttempts = new Map<string, { count: number; expiresAt: number }>();
function checkReferenceLimit(req: Request, res: Response): string | undefined {
  const reference =
    typeof req.body?.reference === "string"
      ? req.body.reference.trim().toUpperCase()
      : "";
  const address = req.ip ?? "unknown";
  const key = `${address}:${reference}`;
  const now = Date.now();
  for (const [storedKey, entry] of trackingAttempts) {
    if (entry.expiresAt <= now) trackingAttempts.delete(storedKey);
  }
  const attempts = trackingAttempts.get(key);
  if (attempts && attempts.count >= 8) {
    res.status(429).json({ error: "Too many attempts. Try again later." });
    return undefined;
  }
  return key;
}

function recordFailedReferenceAttempt(key: string): void {
  const now = Date.now();
  const attempts = trackingAttempts.get(key);
  trackingAttempts.set(key, {
    count: (attempts?.count ?? 0) + 1,
    expiresAt: now + 15 * 60 * 1000,
  });
  if (trackingAttempts.size > 10000) {
    const oldestKeys = trackingAttempts.keys();
    for (let index = 0; index < 1000; index++) {
      const oldest = oldestKeys.next();
      if (oldest.done) break;
      trackingAttempts.delete(oldest.value);
    }
  }
}

const allowedFiles = new Map([
  [".pdf", "application/pdf"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".doc", "application/msword"],
  [
    ".docx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ],
]);
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, fileDirectory),
    filename: (_req, file, callback) => {
      callback(null, `${randomUUID()}${extname(file.originalname).toLowerCase()}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
  fileFilter: (_req, file, callback) => {
    const extension = extname(file.originalname).toLowerCase();
    const expectedMime = allowedFiles.get(extension);
    if (!expectedMime || file.mimetype !== expectedMime) {
      callback(new UploadValidationError("Only PDF, JPG, PNG, DOC and DOCX files are accepted."));
      return;
    }
    callback(null, true);
  },
});

interface UploadedFile {
  originalname: string;
  filename: string;
  mimetype: string;
  path: string;
}

class UploadValidationError extends Error {}

interface ComplaintRow {
  id: string;
  reference: string;
  tracking_hash: string;
  title: string;
  narrative: string;
  category: string;
  advocate_id: string;
  complainant_name: string;
  email: string;
  phone: string | null;
  amount_involved: number | null;
  amount_recovered: number | null;
  status: string;
  owner: string | null;
  created_at: string;
  clock_stage: string;
  stage_started_at: string;
  paused_at: string | null;
  pause_reason: string | null;
  paused_days: number;
  consent_at: string;
  retention_until: string;
  archived_at: string | null;
  ai_json: string | null;
}

function uploadedFiles(req: Request): UploadedFile[] {
  return (req.files as UploadedFile[] | undefined) ?? [];
}

async function removeUploaded(files: UploadedFile[]): Promise<void> {
  await Promise.all(files.map((file) => unlink(file.path).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT") throw error;
  })));
}

async function isValidUpload(file: UploadedFile): Promise<boolean> {
  const content = await readFile(file.path);
  const extension = extname(file.originalname).toLowerCase();
  if (extension === ".pdf") return content.subarray(0, 5).toString() === "%PDF-";
  if (extension === ".png") {
    return content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (extension === ".jpg" || extension === ".jpeg") {
    return content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff;
  }
  if (extension === ".doc") {
    return content.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  }
  return extension === ".docx" && content.subarray(0, 2).toString() === "PK";
}

function trackingCode(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  const value = Array.from(bytes, (byte) => chars[byte % chars.length]).join("");
  return `${value.slice(0, 3)}-${value.slice(3)}`;
}

function hashTrackingCode(code: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(code.toUpperCase(), salt, 64).toString("hex")}`;
}

function verifyTrackingCode(code: unknown, storedHash: string): boolean {
  if (typeof code !== "string" || code.length > 32) return false;
  const [salt, hash] = storedHash.split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(code.trim().toUpperCase(), salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function getComplaint(id: string): ComplaintRow | undefined {
  return db.prepare("SELECT * FROM complaints WHERE id = ?").get(id) as
    | ComplaintRow
    | undefined;
}

function getByReference(reference: unknown): ComplaintRow | undefined {
  if (typeof reference !== "string") return undefined;
  return db.prepare(
    "SELECT * FROM complaints WHERE reference = ? COLLATE NOCASE",
  ).get(reference.trim()) as ComplaintRow | undefined;
}

function verifyPublicAccess(
  reference: unknown,
  code: unknown,
): ComplaintRow | undefined {
  const complaint = getByReference(reference);
  if (!complaint || !verifyTrackingCode(code, complaint.tracking_hash)) {
    return undefined;
  }
  return complaint;
}

function addAudit(
  complaintId: string,
  actor: string,
  action: string,
  isPublic = false,
): void {
  db.prepare(`
    INSERT INTO audit_events (id, complaint_id, at, actor, action, public)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    randomUUID(),
    complaintId,
    new Date().toISOString(),
    actor,
    action,
    isPublic ? 1 : 0,
  );
}

function auditRows(complaintId: string, publicOnly = false) {
  return db.prepare(`
    SELECT id, at, actor, action, public FROM audit_events
    WHERE complaint_id = ? ${publicOnly ? "AND public = 1" : ""}
    ORDER BY at, rowid
  `).all(complaintId) as Array<{
    id: string;
    at: string;
    actor: string;
    action: string;
    public: number;
  }>;
}

function serializeComplaint(complaint: ComplaintRow) {
  const advocate = db.prepare(`
    SELECT id, name, firm FROM advocates WHERE id = ?
  `).get(complaint.advocate_id) as
    | { id: string; name: string; firm: string | null }
    | undefined;
  const evidence = db.prepare(`
    SELECT id, file_name AS fileName, uploaded_at AS uploadedAt
    FROM evidence WHERE complaint_id = ? ORDER BY uploaded_at
  `).all(complaint.id);
  const notes = db.prepare(`
    SELECT id, at, author, kind, text FROM notes
    WHERE complaint_id = ? ORDER BY at, rowid
  `).all(complaint.id);
  const clock: Record<string, unknown> = {
    stage: complaint.clock_stage,
    stageStartedAt: complaint.stage_started_at,
    pausedDays: complaint.paused_days,
  };
  if (complaint.paused_at) clock.pausedAt = complaint.paused_at;
  if (complaint.pause_reason) clock.pauseReason = complaint.pause_reason;
  return {
    id: complaint.id,
    archivedAt: complaint.archived_at ?? undefined,
    reference: complaint.reference,
    title: complaint.title,
    narrative: complaint.narrative,
    category: complaint.category,
    advocateId: complaint.advocate_id,
    advocate,
    complainant: {
      displayName: complaint.complainant_name,
      email: complaint.email,
      phone: complaint.phone ?? undefined,
    },
    amountInvolved: complaint.amount_involved ?? undefined,
    amountRecovered: complaint.amount_recovered ?? undefined,
    status: complaint.status,
    owner: complaint.owner,
    createdAt: complaint.created_at,
    clock,
    evidence,
    notes,
    audit: auditRows(complaint.id).map((event) => ({
      ...event,
      public: Boolean(event.public),
    })),
    ai: complaint.ai_json ? JSON.parse(complaint.ai_json) : undefined,
  };
}

function validString(value: unknown, minimum = 1, maximum = 5000): value is string {
  return typeof value === "string" && value.trim().length >= minimum && value.length <= maximum;
}

function statusCodeFromError(error: unknown): number {
  if (error instanceof NavigatorModelError) return error.status;
  if (error instanceof multer.MulterError) return error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
  if (error instanceof UploadValidationError) return 400;
  return 500;
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/auth/login", loginLimiter, (req, res) => {
  const { email, password } = req.body ?? {};
  if (!validString(email, 3, 254) || !validString(password, 1, 200)) {
    res.status(400).json({ error: "Enter a valid email address and password." });
    return;
  }
  const user = login(email, password, res);
  if (!user) {
    res.status(401).json({ error: "Email or password is incorrect." });
    return;
  }
  res.json({ user });
});

app.post("/api/auth/logout", (req, res) => {
  logout(req, res);
  res.status(204).end();
});

app.get("/api/auth/me", (req, res) => {
  if (!req.staff) {
    res.status(401).json({ error: "Staff sign-in required." });
    return;
  }
  res.json({
    user: {
      email: req.staff.email,
      name: req.staff.name,
      role: req.staff.role,
    },
  });
});

app.get("/api/staff-users", requireAdministrator, (_req, res) => {
  const users = db.prepare(`
    SELECT id, email, name, role, created_at AS createdAt
    FROM staff_users ORDER BY name
  `).all();
  res.json({ users });
});

app.post("/api/staff-users", requireAdministrator, (req, res) => {
  const { email, name, role, password } = req.body ?? {};
  if (
    !validString(email, 5, 254) ||
    !/^\S+@\S+\.\S+$/.test(email.trim()) ||
    !validString(name, 2, 120) ||
    typeof role !== "string" ||
    !(STAFF_ROLES as readonly string[]).includes(role) ||
    !validString(password, 14, 200)
  ) {
    res.status(400).json({
      error: "Provide a valid name, email, role, and password of at least 14 characters.",
    });
    return;
  }
  const salt = randomBytes(16).toString("hex");
  const passwordHash = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
  const user = {
    id: randomUUID(),
    email: email.trim().toLowerCase(),
    name: name.trim(),
    role: role as StaffRole,
    createdAt: new Date().toISOString(),
  };
  try {
    db.prepare(`
      INSERT INTO staff_users (id, email, name, role, password_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(user.id, user.email, user.name, user.role, passwordHash, user.createdAt);
  } catch (error) {
    if (error instanceof Error && error.message.includes("UNIQUE constraint")) {
      res.status(409).json({ error: "A staff account with that email already exists." });
      return;
    }
    throw error;
  }
  res.status(201).json({ user });
});

app.post("/api/navigator", publicLimiter, async (req, res) => {
  const text = req.body?.text;
  if (!validString(text, 2, 4000)) {
    res.status(400).json({ error: "Enter a message of 2 to 4,000 characters." });
    return;
  }
  res.json(await navigateWithModel(text));
});

app.post("/api/track", trackingLimiter, (req, res) => {
  const referenceLimitKey = checkReferenceLimit(req, res);
  if (!referenceLimitKey) return;
  const complaint = verifyPublicAccess(req.body?.reference, req.body?.code);
  if (!complaint) {
    recordFailedReferenceAttempt(referenceLimitKey);
    res.status(401).json({ error: "Invalid reference or tracking code." });
    return;
  }
  res.json({
    reference: complaint.reference,
    title: complaint.title,
    category: complaint.category,
    status: complaint.status,
    createdAt: complaint.created_at,
    audit: auditRows(complaint.id, true).map((event) => ({
      id: event.id,
      at: event.at,
      actor: event.actor,
      action: event.action,
      public: true,
    })),
  });
});

app.post("/api/complaints", publicLimiter, upload.array("files", 5), async (req, res, next) => {
  const files = uploadedFiles(req);
  try {
    const {
      complainantName,
      email,
      phone,
      advocateName,
      firm,
      category,
      title,
      narrative,
      amountInvolved,
      consent,
    } = req.body ?? {};
    if (
      !validString(complainantName, 2, 180) ||
      !validString(email, 5, 254) ||
      !/^\S+@\S+\.\S+$/.test(email.trim()) ||
      (phone != null && phone !== "" && !validString(phone, 7, 40)) ||
      !validString(advocateName, 3, 180) ||
      (firm != null && firm !== "" && !validString(firm, 2, 180)) ||
      !COMPLAINT_CATEGORIES.includes(category) ||
      !validString(title, 5, 90) ||
      !validString(narrative, 40, 20000) ||
      !["true", "on", true].includes(consent)
    ) {
      await removeUploaded(files);
      res.status(400).json({
        error: "Check the required complaint details and confirm consent before submitting.",
      });
      return;
    }
    const amount =
      amountInvolved == null || amountInvolved === ""
        ? undefined
        : Number(amountInvolved);
    if (amount !== undefined && (!Number.isFinite(amount) || amount < 0)) {
      await removeUploaded(files);
      res.status(400).json({ error: "Enter a valid non-negative amount." });
      return;
    }
    const validity = await Promise.all(files.map(isValidUpload));
    if (validity.some((valid) => !valid)) {
      await removeUploaded(files);
      res.status(400).json({ error: "One or more files do not match their file type." });
      return;
    }

    const advocateRows = db.prepare(`
      SELECT id, name, firm FROM advocates ORDER BY name
    `).all() as Advocate[];
    let advocate = findAdvocate(advocateName.trim(), advocateRows);
    if (!advocate) {
      advocate = {
        id: randomUUID(),
        name: advocateName.trim(),
        firm: typeof firm === "string" && firm.trim() ? firm.trim() : undefined,
      };
    }
    const tracking = trackingCode();
    const createdAt = new Date().toISOString();
    const retentionDate = new Date();
    retentionDate.setFullYear(retentionDate.getFullYear() + 7);
    const referenceNumber = db.prepare(`
      SELECT MAX(CAST(REPLACE(reference, 'ULZ-', '') AS INTEGER)) AS max_number
      FROM complaints WHERE reference LIKE 'ULZ-%'
    `).get() as { max_number: number | null };
    const reference = `ULZ-${Math.max(1000, referenceNumber.max_number ?? 0) + 1}`;
    const complaintId = randomUUID();
    const ai = triage({
      narrative: narrative.trim(),
      declaredCategory: category as ComplaintCategory,
      fileCount: files.length,
      amountInvolved: amount,
    });

    const createComplaint = db.transaction(() => {
      db.prepare(`
        INSERT OR IGNORE INTO advocates (id, name, firm, status, created_at)
        VALUES (?, ?, ?, 'Unverified', ?)
      `).run(advocate.id, advocate.name, advocate.firm ?? null, createdAt);
      db.prepare(`
        INSERT INTO complaints (
          id, reference, tracking_hash, title, narrative, category, advocate_id,
          complainant_name, email, phone, amount_involved, status, owner,
          created_at, clock_stage, stage_started_at, paused_days, consent_at,
          retention_until, ai_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Received', NULL, ?, 'Opening', ?, 0, ?, ?, ?)
      `).run(
        complaintId,
        reference,
        hashTrackingCode(tracking),
        title.trim(),
        narrative.trim(),
        category,
        advocate.id,
        complainantName.trim(),
        email.trim(),
        typeof phone === "string" && phone.trim() ? phone.trim() : null,
        amount ?? null,
        createdAt,
        createdAt,
        createdAt,
        retentionDate.toISOString(),
        JSON.stringify(ai),
      );
      for (const file of files) {
        db.prepare(`
          INSERT INTO evidence (id, complaint_id, file_name, storage_name, mime_type, uploaded_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(
          randomUUID(),
          complaintId,
          file.originalname.slice(0, 250),
          file.filename,
          file.mimetype,
          createdAt,
        );
      }
      addAudit(complaintId, "System", "Complaint received", true);
    });
    createComplaint();
    res.status(201).json({ reference, trackingCode: tracking });
  } catch (error) {
    await removeUploaded(files);
    next(error);
  }
});

app.post("/api/evidence", publicLimiter, upload.array("files", 5), async (req, res, next) => {
  const files = uploadedFiles(req);
  try {
    const complaint = verifyPublicAccess(req.body?.reference, req.body?.code);
    if (!complaint) {
      await removeUploaded(files);
      res.status(401).json({ error: "Invalid reference or tracking code." });
      return;
    }
    if (files.length === 0) {
      res.status(400).json({ error: "Attach at least one document." });
      return;
    }
    const validity = await Promise.all(files.map(isValidUpload));
    if (validity.some((valid) => !valid)) {
      await removeUploaded(files);
      res.status(400).json({ error: "One or more files do not match their file type." });
      return;
    }
    const at = new Date().toISOString();
    const saveFiles = db.transaction(() => {
      for (const file of files) {
        db.prepare(`
          INSERT INTO evidence (id, complaint_id, file_name, storage_name, mime_type, uploaded_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(
          randomUUID(),
          complaint.id,
          file.originalname.slice(0, 250),
          file.filename,
          file.mimetype,
          at,
        );
      }
      addAudit(complaint.id, "Complainant", "Additional evidence received", true);
    });
    saveFiles();
    res.status(201).json({ uploaded: files.length });
  } catch (error) {
    await removeUploaded(files);
    next(error);
  }
});

app.get("/api/files/:id", requireStaff, (req, res, next) => {
  const file = db.prepare(`
    SELECT file_name, storage_name, mime_type FROM evidence WHERE id = ?
  `).get(String(req.params.id)) as
    | { file_name: string; storage_name: string; mime_type: string }
    | undefined;
  if (!file) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  res.type(file.mime_type).download(
    resolve(fileDirectory, file.storage_name),
    file.file_name,
    (error) => {
      if (error) next(error);
    },
  );
});

app.get("/api/complaints", requireStaff, (req, res) => {
  const clauses: string[] = [];
  const parameters: unknown[] = [];
  if (typeof req.query.status === "string") {
    if (!CASE_STATUSES.includes(req.query.status as (typeof CASE_STATUSES)[number])) {
      res.status(400).json({ error: "Invalid case status filter." });
      return;
    }
    clauses.push("c.status = ?");
    parameters.push(req.query.status);
  }
  if (typeof req.query.owner === "string") {
    clauses.push("c.owner = ?");
    parameters.push(req.query.owner);
  }
  if (typeof req.query.q === "string" && req.query.q.trim()) {
    const query = `%${req.query.q.trim().slice(0, 100)}%`;
    clauses.push("(c.reference LIKE ? OR c.title LIKE ? OR c.narrative LIKE ? OR c.complainant_name LIKE ? OR a.name LIKE ?)");
    parameters.push(query, query, query, query, query);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const limit = Math.max(1, Math.min(Number(req.query.limit) || 50, 100));
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const rows = db.prepare(`
    SELECT c.* FROM complaints c JOIN advocates a ON a.id = c.advocate_id
    ${where} ORDER BY c.created_at DESC LIMIT ? OFFSET ?
  `).all(...parameters, limit, offset) as ComplaintRow[];
  res.json({
    complaints: rows.map(serializeComplaint),
    limit,
    offset,
  });
});

app.get("/api/complaints/:id", requireStaff, (req, res) => {
  const complaint = getComplaint(String(req.params.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  res.json({ complaint: serializeComplaint(complaint) });
});

app.patch("/api/complaints/:id/status", requireEditor, (req, res) => {
  const { status } = req.body ?? {};
  const complaint = getComplaint(String(req.params.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  if (!CASE_STATUSES.includes(status)) {
    res.status(400).json({ error: "Choose a valid case status." });
    return;
  }
  db.prepare("UPDATE complaints SET status = ? WHERE id = ?").run(status, complaint.id);
  addAudit(complaint.id, req.staff!.name, `Status changed to ${status}`, true);
  res.json({ complaint: serializeComplaint(getComplaint(complaint.id)!) });
});

app.patch("/api/complaints/:id/stage", requireEditor, (req, res) => {
  const { stage } = req.body ?? {};
  const complaint = getComplaint(String(req.params.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  if (!CLOCK_STAGES.includes(stage)) {
    res.status(400).json({ error: "Choose a valid case clock stage." });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE complaints SET clock_stage = ?, stage_started_at = ?,
      paused_at = NULL, pause_reason = NULL, paused_days = 0 WHERE id = ?
  `).run(stage, now, complaint.id);
  addAudit(complaint.id, req.staff!.name, `Case clock moved to "${stage}"`);
  res.json({ complaint: serializeComplaint(getComplaint(complaint.id)!) });
});

app.patch("/api/complaints/:id/owner", requireSupervisor, (req, res) => {
  const owner = req.body?.owner;
  const complaint = getComplaint(String(req.params.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  if (owner !== null && !validString(owner, 2, 120)) {
    res.status(400).json({ error: "Owner must be a staff name or null." });
    return;
  }
  if (
    typeof owner === "string" &&
    !db.prepare("SELECT 1 FROM staff_users WHERE name = ? COLLATE NOCASE").get(owner.trim())
  ) {
    res.status(400).json({ error: "Choose an existing staff member." });
    return;
  }
  db.prepare("UPDATE complaints SET owner = ? WHERE id = ?").run(owner, complaint.id);
  addAudit(
    complaint.id,
    req.staff!.name,
    owner ? `Assigned to ${owner}` : "Unassigned",
  );
  res.json({ complaint: serializeComplaint(getComplaint(complaint.id)!) });
});

app.post("/api/complaints/:id/notes", requireEditor, (req, res) => {
  const { kind, text } = req.body ?? {};
  const complaint = getComplaint(String(req.params.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  if (!["note", "communication"].includes(kind) || !validString(text, 1, 10000)) {
    res.status(400).json({ error: "Provide a valid note or communication record." });
    return;
  }
  const at = new Date().toISOString();
  db.prepare(`
    INSERT INTO notes (id, complaint_id, at, author, kind, text) VALUES (?, ?, ?, ?, ?, ?)
  `).run(randomUUID(), complaint.id, at, req.staff!.name, kind, text.trim());
  addAudit(
    complaint.id,
    req.staff!.name,
    kind === "note" ? "Internal note added" : "Communication recorded",
  );
  res.status(201).json({ complaint: serializeComplaint(getComplaint(complaint.id)!) });
});

app.post("/api/complaints/:id/clock/pause", requireEditor, (req, res) => {
  const { reason } = req.body ?? {};
  const complaint = getComplaint(String(req.params.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  if (!validString(reason, 2, 1000)) {
    res.status(400).json({ error: "A reason is required to pause the case clock." });
    return;
  }
  if (complaint.paused_at) {
    res.status(409).json({ error: "The case clock is already paused." });
    return;
  }
  const now = new Date().toISOString();
  db.prepare(`
    UPDATE complaints SET paused_at = ?, pause_reason = ? WHERE id = ?
  `).run(now, reason.trim(), complaint.id);
  addAudit(complaint.id, req.staff!.name, `Case clock paused: ${reason.trim()}`);
  res.json({ complaint: serializeComplaint(getComplaint(complaint.id)!) });
});

app.post("/api/complaints/:id/clock/resume", requireEditor, (req, res) => {
  const complaint = getComplaint(String(req.params.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  if (!complaint.paused_at) {
    res.status(409).json({ error: "The case clock is not paused." });
    return;
  }
  const pausedDays = Math.max(0, (Date.now() - Date.parse(complaint.paused_at)) / 86_400_000);
  db.prepare(`
    UPDATE complaints SET paused_at = NULL, pause_reason = NULL,
      paused_days = paused_days + ? WHERE id = ?
  `).run(pausedDays, complaint.id);
  addAudit(complaint.id, req.staff!.name, "Case clock resumed");
  res.json({ complaint: serializeComplaint(getComplaint(complaint.id)!) });
});

app.post("/api/complaints/:id/ai/review", requireEditor, (req, res) => {
  const decision = req.body?.decision;
  const complaint = getComplaint(String(req.params.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  if (!["approved", "rejected"].includes(decision)) {
    res.status(400).json({ error: "Choose approved or rejected." });
    return;
  }
  const suggestion = complaint.ai_json ? JSON.parse(complaint.ai_json) : null;
  if (!suggestion || suggestion.status !== "pending") {
    res.status(409).json({ error: "No pending AI suggestion is available." });
    return;
  }
  const reviewed = {
    ...suggestion,
    status: decision,
    reviewedBy: req.staff!.name,
  };
  db.prepare("UPDATE complaints SET ai_json = ? WHERE id = ?").run(
    JSON.stringify(reviewed),
    complaint.id,
  );
  addAudit(complaint.id, req.staff!.name, `AI suggestion ${decision}`);
  res.json({ complaint: serializeComplaint(getComplaint(complaint.id)!) });
});

app.post("/api/complaints/:id/advocate/link", requireEditor, (req, res) => {
  const complaint = getComplaint(String(req.params.id));
  const advocateId = req.body?.advocateId;
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  const advocate = db.prepare("SELECT id, name FROM advocates WHERE id = ?")
    .get(advocateId) as { id: string; name: string } | undefined;
  if (!advocate) {
    res.status(404).json({ error: "Advocate not found." });
    return;
  }
  db.prepare("UPDATE complaints SET advocate_id = ? WHERE id = ?").run(
    advocate.id,
    complaint.id,
  );
  addAudit(complaint.id, req.staff!.name, `Advocate linked: ${advocate.name}`);
  res.json({ complaint: serializeComplaint(getComplaint(complaint.id)!) });
});

app.post("/api/complaints/:id/advocate/separate", requireEditor, (req, res) => {
  const complaint = getComplaint(String(req.params.id));
  if (!complaint) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  const existing = db.prepare("SELECT name, firm FROM advocates WHERE id = ?")
    .get(complaint.advocate_id) as { name: string; firm: string | null } | undefined;
  if (!existing) {
    res.status(409).json({ error: "The linked advocate record is missing." });
    return;
  }
  const newId = randomUUID();
  db.prepare(`
    INSERT INTO advocates (id, name, firm, status, created_at)
    VALUES (?, ?, ?, 'Unverified', ?)
  `).run(newId, existing.name, existing.firm, new Date().toISOString());
  db.prepare("UPDATE complaints SET advocate_id = ? WHERE id = ?").run(newId, complaint.id);
  addAudit(complaint.id, req.staff!.name, "Advocate record kept separate");
  res.json({ complaint: serializeComplaint(getComplaint(complaint.id)!) });
});

app.get("/api/advocates", requireStaff, (req, res) => {
  const q = typeof req.query.q === "string" ? `%${req.query.q.trim().slice(0, 100)}%` : "%";
  const advocates = db.prepare(`
    SELECT id, name, firm, town, license_number AS licenseNumber,
      status, detail FROM advocates WHERE name LIKE ? OR firm LIKE ?
    ORDER BY name LIMIT 100
  `).all(q, q);
  res.json({ advocates });
});

app.get("/api/advocates/:id", requireStaff, (req, res) => {
  const advocate = db.prepare(`
    SELECT id, name, firm, town, license_number AS licenseNumber,
      status, detail FROM advocates WHERE id = ?
  `).get(String(req.params.id));
  if (!advocate) {
    res.status(404).json({ error: "Advocate not found." });
    return;
  }
  res.json({ advocate });
});

app.get("/api/verify-advocate", publicLimiter, (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (query.length < 2 || query.length > 120) {
    res.status(400).json({ error: "Enter at least 2 characters to search." });
    return;
  }
  const pattern = `%${query}%`;
  const advocates = db.prepare(`
    SELECT id, name, firm, town, license_number AS licenseNumber,
      status, detail FROM advocates
    WHERE name LIKE ? OR firm LIKE ? OR license_number LIKE ?
    ORDER BY name LIMIT 20
  `).all(pattern, pattern, pattern);
  res.json({
    advocates,
    source: "Local case records; not a live Law Society of Kenya register.",
    registryUrl: "https://lsk.or.ke/",
  });
});

app.get("/api/hearings", publicLimiter, (req, res) => {
  const reference = req.query.reference;
  const code = req.query.code;
  let hearings;
  if (typeof reference === "string" && typeof code === "string") {
    const complaint = verifyPublicAccess(reference, code);
    if (!complaint) {
      res.status(401).json({ error: "Invalid reference or tracking code." });
      return;
    }
    hearings = db.prepare(`
      SELECT id, title, kind, starts_at AS startsAt, location,
        virtual_link AS virtualLink FROM hearings
      WHERE complaint_id = ? AND starts_at >= ? ORDER BY starts_at
    `).all(complaint.id, new Date().toISOString());
  } else {
    hearings = db.prepare(`
      SELECT id, title, kind, starts_at AS startsAt, location,
        virtual_link AS virtualLink FROM hearings
      WHERE complaint_id IS NULL AND starts_at >= ? ORDER BY starts_at
    `).all(new Date().toISOString());
  }
  res.json({ hearings });
});

app.post("/api/hearings", requireEditor, (req, res) => {
  const { title, kind, startsAt, location, virtualLink, complaintId } = req.body ?? {};
  if (
    !validString(title, 3, 180) ||
    !["Mediation", "Mention", "Summons", "Tribunal"].includes(kind) ||
    !validString(startsAt, 20, 40) ||
    !Number.isFinite(Date.parse(startsAt)) ||
    (location != null && location !== "" && !validString(location, 2, 250)) ||
    (virtualLink != null && virtualLink !== "" && !validString(virtualLink, 8, 1000))
  ) {
    res.status(400).json({ error: "Provide a valid hearing title, type, date and details." });
    return;
  }
  if (complaintId != null && !getComplaint(String(complaintId))) {
    res.status(404).json({ error: "Complaint not found." });
    return;
  }
  const id = randomUUID();
  db.prepare(`
    INSERT INTO hearings (id, title, kind, starts_at, location, virtual_link, complaint_id, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    title.trim(),
    kind,
    new Date(startsAt).toISOString(),
    typeof location === "string" && location.trim() ? location.trim() : null,
    typeof virtualLink === "string" && virtualLink.trim() ? virtualLink.trim() : null,
    complaintId ?? null,
    new Date().toISOString(),
  );
  if (complaintId) addAudit(String(complaintId), req.staff!.name, `Hearing scheduled: ${kind}`);
  res.status(201).json({ id });
});

app.get("/api/help-guides", (_req, res) => {
  res.json({
    guides: [
      {
        id: "mandate",
        title: "What the Commission handles",
        body: "The Advocates Complaints Commission handles complaints about the professional conduct of advocates. Complaints about judges and magistrates should be directed to the Judicial Service Commission.",
      },
      {
        id: "documents",
        title: "Documents to prepare",
        body: "Attach relevant engagement or retainer agreements, receipts, fee notes, bank or M-Pesa records, correspondence, and documents showing dates and steps taken.",
      },
      {
        id: "timelines",
        title: "What happens next",
        body: "An officer reviews each complaint and may request more information. Timeframes depend on the facts and the process required; use your private reference and tracking code to check updates.",
      },
    ],
  });
});

app.get("/api/audit", requireStaff, (req, res) => {
  if (!["Administrator", "Read-only auditor"].includes(req.staff!.role)) {
    res.status(403).json({ error: "Administrator or auditor access required." });
    return;
  }
  const limit = Math.max(1, Math.min(Number(req.query.limit) || 100, 500));
  const events = db.prepare(`
    SELECT e.id, e.complaint_id AS complaintId, c.reference, e.at,
      e.actor, e.action, e.public
    FROM audit_events e JOIN complaints c ON c.id = e.complaint_id
    ORDER BY e.at DESC, e.rowid DESC LIMIT ?
  `).all(limit);
  res.json({ events });
});

app.use((_req, res) => {
  res.status(404).json({ error: "API route not found." });
});

const errorHandler: ErrorRequestHandler = async (error, req, res, _next) => {
  if (res.headersSent) {
    _next(error);
    return;
  }
  const status = statusCodeFromError(error);
  if (status !== 400) {
    console.error("API request failed:", error);
  }
  try {
    await removeUploaded(uploadedFiles(req));
  } catch (cleanupError) {
    console.error("Uploaded file cleanup failed:", cleanupError);
  }
  const message =
    error instanceof UploadValidationError
      ? error.message
      : error instanceof multer.MulterError
        ? error.code === "LIMIT_FILE_SIZE"
          ? "Each file must be 10 MB or smaller."
          : error.code === "LIMIT_FILE_COUNT"
            ? "Upload no more than 5 files at a time."
            : "Invalid file upload."
      : error instanceof Error && status === 400
        ? error.message
        : status === 502 && error instanceof NavigatorModelError
          ? error.message
          : "The request could not be completed.";
  if (!res.headersSent) res.status(status).json({ error: message });
};
app.use(errorHandler);

export default app;
