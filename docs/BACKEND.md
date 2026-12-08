# Backend handoff

The frontend keeps its data in the browser through `src/store/CaseStore.tsx`. Each function in that store becomes one call to this API. The shapes are in `src/types/index.ts` and the fixed lists in `src/lib/constants.ts`: please use the same names and values.

## Endpoints (proposal)

| Method and path | Who | Replaces | Notes |
|---|---|---|---|
| `POST /api/complaints` | public | `submitComplaint` | Multipart (files). Returns `{ reference, trackingCode }`. Runs advocate matching and triage. |
| `POST /api/track` | public | `findForTracking` | Body `{ reference, code }`. Returns the public fields only. Rate limited. |
| `POST /api/auth/login`, `/logout`, `GET /api/auth/me` | staff | `login`, `logout` | Server-side sessions or JWT in an httpOnly cookie. |
| `GET /api/complaints`, `GET /api/complaints/:id` | staff | `complaints` | Filters: status, owner, text search. |
| `PATCH /api/complaints/:id/status` | officer+ | `setStatus` | Body `{ status }`. Public audit event. |
| `PATCH /api/complaints/:id/stage` | officer+ | `setStage` | Restarts the stage clock. |
| `PATCH /api/complaints/:id/owner` | supervisor+ | `assign` | Body `{ owner }` or `null`. |
| `POST /api/complaints/:id/notes` | officer+ | `addNote` | `kind`: `note` or `communication`. |
| `POST /api/complaints/:id/clock/pause`, `/resume` | officer+ | `pauseClock`, `resumeClock` | Pause needs a reason. |
| `POST /api/complaints/:id/ai/review` | officer+ | `reviewAi` | Body `{ decision: "approved" \| "rejected" }`. |
| `POST /api/complaints/:id/advocate/link` | officer+ | `linkAdvocate` | Body `{ advocateId }`. |
| `POST /api/complaints/:id/advocate/separate` | officer+ | `keepAdvocateSeparate` | |
| `GET /api/advocates`, `GET /api/advocates/:id` | staff | `advocates` | |
| `GET /api/audit` | admin, auditor | audit trail | Read only. |

## Rules the server must enforce

1. **Permissions on the server.** The frontend hides buttons, but only the server enforces roles (see `STAFF_ROLES`): auditors read only, only supervisors and administrators assign.
2. **The audit trail is append only.** The server writes every audit event, taking the actor from the session and the time from the server clock, never from the request. Each event has a `public` flag; the tracking endpoint returns only events where it is true.
3. **Tracking codes.** Store only a hash of the code. Return the code once, at submission. Return the same generic error whether the reference or the code is wrong, and limit attempts per IP and per reference.
4. **Public tracking returns only** `reference`, `title`, `category`, `status`, `createdAt` and public audit events. Never the narrative, complainant details or notes.
5. **Advocate matching** follows `resolveAdvocate` in `src/lib/match.ts`: a number match is confirmed, a similar name with the same firm or town is probable, a name alone creates a record flagged for officer review, and a different number is never linked. Please port this logic exactly.
6. **Files.** Validate type and size (10 MB, 5 files), store outside the web root, scan if possible, serve through authenticated URLs.
7. **Personal data (Data Protection Act, 2019).** Collect only what is needed, record consent, set a retention period, and keep complainant details visible to staff only.

## AI triage

`src/lib/triage.ts` is rule-based today. The backend exposes the same result shape (`AiSuggestion`) from a model-backed service: category, one-line summary, missing information, confidence and `source: "model"`. Redact names, phone numbers and ID numbers before sending text to an external model. Keep API keys on the server only. A suggestion is always `pending` until an officer approves or rejects it.

## Environment

```
VITE_API_URL=http://localhost:4000      # frontend: base URL of the API
DATABASE_URL=...                         # backend only
SESSION_SECRET=...                       # backend only
MODEL_API_KEY=...                        # backend only, never in the frontend
```

## Suggested order of work

1. Database tables from `src/types/index.ts` and seed them from `src/data/seed.ts`.
2. Auth and roles, then `POST /api/complaints` and `POST /api/track`.
3. Staff read endpoints, then the update endpoints.
4. Audit log, file storage, rate limiting.
5. AI triage service.