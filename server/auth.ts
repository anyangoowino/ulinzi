import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { db, validRole } from "./db";

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const COOKIE_NAME = "ulinzi_session";

export interface StaffIdentity {
  id: string;
  email: string;
  name: string;
  role: string;
}

declare module "express-serve-static-core" {
  interface Request {
    staff?: StaffIdentity;
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function setSessionCookie(res: Response, token: string, maxAge: number): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/api; Max-Age=${maxAge}${secure}`,
  );
}

function getCookie(req: Request, name: string): string | undefined {
  const cookie = req.headers.cookie
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  return cookie?.slice(name.length + 1);
}

export function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const token = getCookie(req, COOKIE_NAME);
  if (!token || !/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    next();
    return;
  }

  const session = db.prepare(`
    SELECT u.id, u.email, u.name, u.role, s.expires_at
    FROM sessions s JOIN staff_users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `).get(hashToken(token)) as (StaffIdentity & { expires_at: string }) | undefined;

  if (!session || Date.parse(session.expires_at) <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
    next();
    return;
  }

  req.staff = {
    id: session.id,
    email: session.email,
    name: session.name,
    role: session.role,
  };
  next();
}

export function login(
  email: string,
  password: string,
  res: Response,
): Omit<StaffIdentity, "id"> | null {
  const user = db.prepare(`
    SELECT id, email, name, role, password_hash
    FROM staff_users WHERE email = ? COLLATE NOCASE
  `).get(email.trim()) as
    | (StaffIdentity & { password_hash: string })
    | undefined;
  if (!user || !validRole(user.role)) {
    scryptSync(password, "ulinzi-login-protection", 64);
    return null;
  }

  const [salt, storedHash] = user.password_hash.split(":");
  if (!salt || !storedHash) return null;
  const expected = Buffer.from(storedHash, "hex");
  const actual = scryptSync(password, salt, expected.length);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(
    new Date().toISOString(),
  );
  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)
  `).run(hashToken(token), user.id, expiresAt);
  setSessionCookie(res, token, SESSION_TTL_MS / 1000);
  return { email: user.email, name: user.name, role: user.role };
}

export function logout(req: Request, res: Response): void {
  const token = getCookie(req, COOKIE_NAME);
  if (token) {
    db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashToken(token));
  }
  setSessionCookie(res, "", 0);
}

export function requireStaff(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.staff) {
    res.status(401).json({ error: "Staff sign-in required." });
    return;
  }
  next();
}

export function requireEditor(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.staff) {
    res.status(401).json({ error: "Staff sign-in required." });
    return;
  }
  if (req.staff.role === "Read-only auditor") {
    res.status(403).json({ error: "This account has read-only access." });
    return;
  }
  next();
}

export function requireSupervisor(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.staff) {
    res.status(401).json({ error: "Staff sign-in required." });
    return;
  }
  if (!["Supervisor", "Administrator"].includes(req.staff.role)) {
    res.status(403).json({ error: "Supervisor access required." });
    return;
  }
  next();
}

export function requireAdministrator(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (!req.staff) {
    res.status(401).json({ error: "Staff sign-in required." });
    return;
  }
  if (req.staff.role !== "Administrator") {
    res.status(403).json({ error: "Administrator access required." });
    return;
  }
  next();
}
