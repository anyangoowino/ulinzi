import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { seedAdvocates, seedComplaints } from "../data/seed";
import { staffAccounts } from "../data/staff";
import { findAdvocate } from "../lib/match";
import { triage } from "../lib/triage";

import type {
  Advocate,
  AuditEvent,
  CaseStatus,
  ClockStage,
  Complaint,
  NewComplaintInput,
  StaffUser,
} from "../types";

/**
 * Application state and actions. Records are kept in the browser (localStorage).
 * Each action maps to a single server call when a data service is connected.
 */

const STORAGE_KEY = "ulinzi-demo-v1";
const USER_KEY = "ulinzi-user-v1";

interface Data {
  complaints: Complaint[];
  advocates: Advocate[];
}

/** Information that is safe to return to the public tracking page. */
export type PublicTrackingResult = Pick<
  Complaint,
  "reference" | "title" | "status" | "createdAt" | "category"
> & {
  audit: AuditEvent[];
};

function loadData(): Data {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Data;
  } catch {
    // Fall back to fictional seed data if storage is unavailable or invalid.
  }

  return {
    complaints: seedComplaints,
    advocates: seedAdvocates,
  };
}

function loadUser(): StaffUser | null {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    if (raw) return JSON.parse(raw) as StaffUser;
  } catch {
    // Ignore unavailable or invalid session storage.
  }

  return null;
}

const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => new Date().toISOString();

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function makeTrackingCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const chars = Array.from(
    bytes,
    (byte) => CODE_CHARS[byte % CODE_CHARS.length],
  );

  return `${chars.slice(0, 3).join("")}-${chars.slice(3).join("")}`;
}

interface StoreValue {
  complaints: Complaint[];
  advocates: Advocate[];
  user: StaffUser | null;

  canEdit: boolean;
  canAssign: boolean;

  login: (name: string, password: string) => boolean;
  logout: () => void;

  submitComplaint: (input: NewComplaintInput) => Complaint;
  findForTracking: (
    reference: string,
    code: string,
  ) => PublicTrackingResult | null;

  setStatus: (id: string, status: CaseStatus) => void;
  setStage: (id: string, stage: ClockStage) => void;
  assign: (id: string, owner: string | null) => void;
  addNote: (id: string, kind: "note" | "communication", text: string) => void;

  pauseClock: (id: string, reason: string) => void;
  resumeClock: (id: string) => void;

  reviewAi: (id: string, decision: "approved" | "rejected") => void;
  addAdvocate: (name: string, firm?: string) => Advocate | null;
  deleteAdvocate: (id: string) => boolean;
  archiveCase: (id: string, archived: boolean) => void;

  resetDemo: () => void;
}

const Ctx = createContext<StoreValue | null>(null);

export function CaseStoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Data>(loadData);
  const [user, setUser] = useState<StaffUser | null>(loadUser);

  const canEdit = !!user && user.role !== "Read-only auditor";

  const canAssign =
    !!user && (user.role === "Supervisor" || user.role === "Administrator");

  const actor = user?.name ?? "System";

  const commit = useCallback((next: Data) => {
    setData(next);

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // The app continues to work in memory if storage is unavailable.
    }
  }, []);

  /**
   * Update one complaint and record the change in its audit trail.
   */
  const change = useCallback(
    (
      id: string,
      edit: (complaint: Complaint) => Complaint,
      action: string,
      isPublic = false,
    ) => {
      const existing = data.complaints.find((complaint) => complaint.id === id);

      if (!existing) return;

      const edited = edit(existing);

      const auditEvent: AuditEvent = {
        id: uid(),
        at: now(),
        actor,
        action,
        public: isPublic,
      };

      commit({
        ...data,
        complaints: data.complaints.map((complaint) =>
          complaint.id === id
            ? {
                ...edited,
                audit: [...edited.audit, auditEvent],
              }
            : complaint,
        ),
      });
    },
    [data, commit, actor],
  );

  const value = useMemo<StoreValue>(
    () => ({
      complaints: data.complaints,
      advocates: data.advocates,
      user,

      canEdit,
      canAssign,

      /**
       * DEMO LOGIN ONLY.
       * This does not verify a real staff identity.
       */
           login: (email, password) => {
        const acc = staffAccounts.find(
          (a) => a.email.toLowerCase() === email.trim().toLowerCase() && a.password === password,
        )
        if (!acc) return false
        const u: StaffUser = { name: acc.name, role: acc.role }
        setUser(u)
        try { sessionStorage.setItem(USER_KEY, JSON.stringify(u)) } catch { /* ignore */ }
        return true
      },

      logout: () => {
        setUser(null);

        try {
          sessionStorage.removeItem(USER_KEY);
        } catch {
          // Ignore unavailable session storage.
        }
      },

      /**
       * Public complaint submission.
       * A tracking code is generated for the complainant.
       */
      submitComplaint: (input) => {
        const possibleMatch = findAdvocate(input.advocateName, data.advocates);

        let advocate = possibleMatch;
        let advocates = data.advocates;

        if (!advocate) {
          advocate = {
            id: `adv-${uid()}`,
            name: input.advocateName.trim(),
            firm: input.firm?.trim() || undefined,
          };

          advocates = [...advocates, advocate];
        }

        const maxNum = Math.max(
          1000,
          ...data.complaints.map(
            (complaint) => Number(complaint.reference.replace(/\D/g, "")) || 0,
          ),
        );

        const created = now();

        const complaint: Complaint = {
          id: `c-${uid()}`,
          reference: `ULZ-${maxNum + 1}`,
          trackingCode: makeTrackingCode(),

          title: input.title.trim(),
          narrative: input.narrative.trim(),
          category: input.category,
          advocateId: advocate.id,

          complainant: {
            displayName: input.complainantName.trim(),
            email: input.email.trim(),
            phone: input.phone?.trim() || undefined,
          },

          amountInvolved: input.amountInvolved,

          status: "Received",
          owner: null,
          createdAt: created,

          clock: {
            stage: "Opening",
            stageStartedAt: created,
            pausedDays: 0,
          },

          evidence: input.fileNames.map((fileName) => ({
            id: uid(),
            fileName,
            uploadedAt: created,
          })),

          notes: [],

          audit: [
            {
              id: uid(),
              at: created,
              actor: "System",
              action: "Complaint received",
              public: true,
            },
          ],

          ai: triage({
            narrative: input.narrative,
            declaredCategory: input.category,
            fileCount: input.fileNames.length,
            amountInvolved: input.amountInvolved,
          }),
        };

        commit({
          complaints: [complaint, ...data.complaints],
          advocates,
        });

        return complaint;
      },

      /**
       * Verify both credentials, then return only public information.
       * Never return the tracking code or internal case information.
       */
      findForTracking: (reference, code) => {
        const complaint = data.complaints.find(
          (item) =>
            item.reference.toLowerCase() === reference.trim().toLowerCase() &&
            item.trackingCode.toLowerCase() === code.trim().toLowerCase(),
        );

        if (!complaint) return null;

        return {
          reference: complaint.reference,
          title: complaint.title,
          category: complaint.category,
          status: complaint.status,
          createdAt: complaint.createdAt,
          audit: complaint.audit.filter((event) => event.public),
        };
      },

      setStatus: (id, status) => {
        if (!canEdit) return;

        change(
          id,
          (complaint) => ({ ...complaint, status }),
          `Status changed to ${status}`,
          true,
        );
      },

      setStage: (id, stage) => {
        if (!canEdit) return;

        change(
          id,
          (complaint) => ({
            ...complaint,
            clock: {
              stage,
              stageStartedAt: now(),
              pausedDays: 0,
            },
          }),
          `Case clock moved to "${stage}"`,
        );
      },

      assign: (id, owner) => {
        if (!canAssign) return;

        change(
          id,
          (complaint) => ({ ...complaint, owner }),
          owner ? `Assigned to ${owner}` : "Unassigned",
        );
      },

      addNote: (id, kind, text) => {
        if (!canEdit) return;

        const cleanText = text.trim();
        if (!cleanText) return;

        change(
          id,
          (complaint) => ({
            ...complaint,
            notes: [
              ...complaint.notes,
              {
                id: uid(),
                at: now(),
                author: actor,
                kind,
                text: cleanText,
              },
            ],
          }),
          kind === "note" ? "Internal note added" : "Communication recorded",
        );
      },

      pauseClock: (id, reason) => {
        if (!canEdit) return;

        const cleanReason = reason.trim();
        if (!cleanReason) return;

        const complaint = data.complaints.find((item) => item.id === id);

        if (!complaint || complaint.clock.pausedAt) return;

        change(
          id,
          (current) => ({
            ...current,
            clock: {
              ...current.clock,
              pausedAt: now(),
              pauseReason: cleanReason,
            },
          }),
          `Case clock paused: ${cleanReason}`,
        );
      },

      resumeClock: (id) => {
        if (!canEdit) return;

        const complaint = data.complaints.find((item) => item.id === id);

        if (!complaint?.clock.pausedAt) return;

        change(
          id,
          (current) => {
            const pausedFor =
              (Date.now() - new Date(current.clock.pausedAt!).getTime()) /
              86_400_000;

            return {
              ...current,
              clock: {
                ...current.clock,
                pausedAt: undefined,
                pauseReason: undefined,
                pausedDays: current.clock.pausedDays + pausedFor,
              },
            };
          },
          "Case clock resumed",
        );
      },

      reviewAi: (id, decision) => {
        if (!canEdit) return;

        const complaint = data.complaints.find((item) => item.id === id);

        if (!complaint?.ai || complaint.ai.status !== "pending") return;

        change(
          id,
          (current) =>
            current.ai
              ? {
                  ...current,
                  ai: {
                    ...current.ai,
                    status: decision,
                    reviewedBy: actor,
                  },
                }
              : current,
          `AI suggestion ${decision}`,
        );
      },

      addAdvocate: (name, firm) => {
        if (!canEdit) return null;

        const cleanName = name.trim();
        if (!cleanName) return null;

        const existing = findAdvocate(cleanName, data.advocates);
        if (existing) return existing;

        const advocate: Advocate = {
          id: `adv-${uid()}`,
          name: cleanName,
          firm: firm?.trim() || undefined,
        };

        commit({ ...data, advocates: [...data.advocates, advocate] });
        return advocate;
      },

      deleteAdvocate: (id) => {
        if (!canEdit) return false;
        if (data.complaints.some((complaint) => complaint.advocateId === id))
          return false;

        const advocates = data.advocates.filter((advocate) => advocate.id !== id);
        if (advocates.length === data.advocates.length) return false;

        commit({ ...data, advocates });
        return true;
      },

      archiveCase: (id, archived) => {
        if (user?.role !== "Administrator") return;

        const complaint = data.complaints.find((item) => item.id === id);
        if (!complaint || Boolean(complaint.archivedAt) === archived) return;

        change(
          id,
          (current) => ({
            ...current,
            archivedAt: archived ? now() : undefined,
          }),
          archived ? "Case archived" : "Case restored from archive",
        );
      },

      /**
       * Destructive demo action: administrator only.
       */
      resetDemo: () => {
        if (user?.role !== "Administrator") return;

        commit({
          complaints: seedComplaints,
          advocates: seedAdvocates,
        });
      },
    }),
    [data, user, canEdit, canAssign, actor, change, commit],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore(): StoreValue {
  const value = useContext(Ctx);

  if (!value) {
    throw new Error("useStore must be used inside <CaseStoreProvider>");
  }

  return value;
}
