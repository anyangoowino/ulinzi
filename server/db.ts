import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import Database from "better-sqlite3";
import { randomUUID, scryptSync, randomBytes } from "node:crypto";
import { seedAdvocates } from "../src/data/seed";
import { STAFF_ROLES } from "../src/lib/constants";
import type { StaffRole } from "../src/types";

const databasePath = resolve(process.env.DATABASE_PATH ?? "data/ulinzi.sqlite");
mkdirSync(dirname(databasePath), { recursive: true });

export const db = new Database(databasePath);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS staff_users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('Review officer', 'Supervisor', 'Administrator', 'Read-only auditor')),
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS advocates (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    firm TEXT,
    town TEXT,
    license_number TEXT,
    status TEXT NOT NULL DEFAULT 'Unverified',
    detail TEXT,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS complaints (
    id TEXT PRIMARY KEY,
    reference TEXT NOT NULL UNIQUE,
    tracking_hash TEXT NOT NULL,
    title TEXT NOT NULL,
    narrative TEXT NOT NULL,
    category TEXT NOT NULL,
    advocate_id TEXT NOT NULL REFERENCES advocates(id),
    complainant_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    amount_involved REAL,
    amount_recovered REAL,
    status TEXT NOT NULL,
    owner TEXT,
    created_at TEXT NOT NULL,
    clock_stage TEXT NOT NULL,
    stage_started_at TEXT NOT NULL,
    paused_at TEXT,
    pause_reason TEXT,
    paused_days REAL NOT NULL DEFAULT 0,
    consent_at TEXT NOT NULL,
    retention_until TEXT NOT NULL,
    archived_at TEXT,
    ai_json TEXT
  );
  CREATE TABLE IF NOT EXISTS evidence (
    id TEXT PRIMARY KEY,
    complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    storage_name TEXT NOT NULL UNIQUE,
    mime_type TEXT NOT NULL,
    uploaded_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS notes (
    id TEXT PRIMARY KEY,
    complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    at TEXT NOT NULL,
    author TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('note', 'communication')),
    text TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS audit_events (
    id TEXT PRIMARY KEY,
    complaint_id TEXT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    at TEXT NOT NULL,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    public INTEGER NOT NULL CHECK (public IN (0, 1))
  );
  CREATE TRIGGER IF NOT EXISTS audit_events_no_update
    BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit events are append-only'); END;
  CREATE TRIGGER IF NOT EXISTS audit_events_no_delete
    BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT, 'audit events are append-only'); END;
  CREATE TABLE IF NOT EXISTS hearings (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    kind TEXT NOT NULL,
    starts_at TEXT NOT NULL,
    location TEXT,
    virtual_link TEXT,
    complaint_id TEXT REFERENCES complaints(id),
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS complaints_status_idx ON complaints(status);
  CREATE INDEX IF NOT EXISTS complaints_owner_idx ON complaints(owner);
  CREATE INDEX IF NOT EXISTS audit_complaint_idx ON audit_events(complaint_id, at);
  CREATE INDEX IF NOT EXISTS evidence_complaint_idx ON evidence(complaint_id);
`);

const insertAdvocate = db.prepare(`
  INSERT OR IGNORE INTO advocates (id, name, firm, status, created_at)
  VALUES (?, ?, ?, 'Unverified', ?)
`);
const seedAdvocateRows = db.prepare("SELECT COUNT(*) AS count FROM advocates")
  .get() as { count: number };
if (seedAdvocateRows.count === 0) {
  const now = new Date().toISOString();
  const seed = db.transaction(() => {
    for (const advocate of seedAdvocates) {
      insertAdvocate.run(advocate.id, advocate.name, advocate.firm ?? null, now);
    }
  });
  seed();
}

const bootstrapEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim();
const bootstrapPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
if (bootstrapEmail && bootstrapPassword) {
  if (bootstrapPassword.length < 14) {
    throw new Error("BOOTSTRAP_ADMIN_PASSWORD must be at least 14 characters.");
  }
  const existing = db.prepare("SELECT id FROM staff_users WHERE email = ?")
    .get(bootstrapEmail);
  if (!existing) {
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(bootstrapPassword, salt, 64).toString("hex");
    db.prepare(`
      INSERT INTO staff_users (id, email, name, role, password_hash, created_at)
      VALUES (?, ?, ?, 'Administrator', ?, ?)
    `).run(
      randomUUID(),
      bootstrapEmail,
      process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "ACC Administrator",
      `${salt}:${hash}`,
      new Date().toISOString(),
    );
  }
}

export function validRole(value: string): value is StaffRole {
  return (STAFF_ROLES as readonly string[]).includes(value);
}
