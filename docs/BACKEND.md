# Backend API

The API is an Express service backed by SQLite. It is implemented in `server/`
and listens on `127.0.0.1:4000` by default. It shares the current case status,
category, stage, role, advocate-matching and rule-triage definitions from `src/`.
The existing React store still runs its demo data locally; it is not connected
to this API yet.

## Run locally

Requires Node 20.19+ or 22.12+.

1. Copy `.env.example` to `.env`.
2. Set `BOOTSTRAP_ADMIN_EMAIL` and a unique `BOOTSTRAP_ADMIN_PASSWORD` of at
   least 14 characters. The first configured account is created as an
   Administrator; subsequent starts do not reset its password.
3. Run `npm run api` and check `GET http://127.0.0.1:4000/api/health`.
4. Run `npm run test:api` for navigator routing tests.

Never commit `.env`, the SQLite database, session data, uploaded documents, or
model keys. Uploaded documents are stored outside the web root in
`private-uploads/` by default and are only served to signed-in staff.

## API

All routes are prefixed with `/api`. JSON request bodies are used unless the
route says multipart. Errors have the shape `{ "error": "..." }`.

| Method and path | Access | Purpose |
|---|---|---|
| `GET /health` | public | Liveness |
| `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | public/session | Staff sessions use opaque, hashed server-side tokens in HttpOnly, SameSite cookies |
| `GET/POST /staff-users` | administrator | List or create staff accounts |
| `POST /navigator` | public, rate limited | `{ "text": "..." }` → constrained route, parameters, clarification and evidence guidance |
| `POST /complaints` | public, rate limited | Multipart complaint fields and up to 5 `files`; consent is required |
| `POST /track` | public, rate limited | `{ "reference": "...", "code": "..." }`; returns public fields and public audit events only |
| `POST /evidence` | public, rate limited | Multipart `reference`, `code` and up to 5 `files` for an existing case |
| `GET /files/:id` | staff | Download an attachment |
| `GET /complaints`, `GET /complaints/:id` | staff | Search/filter complaints and view staff-only case details |
| `PATCH /complaints/:id/status`, `/stage`, `/owner` | editor / supervisor | Update status, case clock stage or assignment |
| `POST /complaints/:id/notes` | editor | Add an internal note or communication record |
| `POST /complaints/:id/clock/pause`, `/resume` | editor | Pause with a reason or resume the case clock |
| `POST /complaints/:id/ai/review` | editor | Approve or reject a pending triage suggestion |
| `POST /complaints/:id/advocate/link`, `/separate` | editor | Link an advocate record or keep this case on a separate record |
| `GET /advocates`, `GET /advocates/:id` | staff | Search and view advocate records |
| `GET /verify-advocate?q=...` | public, rate limited | Search local records; explicitly not a live LSK register |
| `GET /hearings` | public | Public calendar items; case-specific hearings require `reference` and `code` query parameters |
| `POST /hearings` | editor | Schedule a mediation, mention, summons or tribunal session |
| `GET /help-guides` | public | Plain-language mandate, document and process guidance |
| `GET /audit` | administrator or auditor | Read-only audit trail |

`POST /complaints` accepts `complainantName`, `email`, optional `phone`,
`advocateName`, optional `firm`, `category`, `title`, `narrative`, optional
`amountInvolved`, and `consent=true`. It returns `{ reference, trackingCode }`;
the tracking code is never stored in clear text or returned again. Tracking
errors do not disclose whether the reference or code was incorrect. Attempts
are limited per IP and reference.

## Security and handling

- Server authorization enforces roles: auditors are read-only; only
  supervisors and administrators can assign; only administrators manage staff.
- Session tokens and tracking codes are randomly generated and stored as
  cryptographic hashes. Login, tracking, and public operations are rate limited.
- Audit events take their actor and timestamp from the server and have SQLite
  triggers preventing edits or deletion. Only explicitly public events appear
  in tracking responses.
- Tracking responses include only `reference`, `title`, `category`, `status`,
  `createdAt`, and public audit events.
- Uploads are limited to five files and 10 MB per file, checked against
  extension, MIME type and file signature, stored outside the web root, and
  served as authenticated downloads. Malware scanning requires an external
  scanner and is not configured in this prototype.
- Consent time and a seven-year retention date are recorded with each complaint.
  The retention date is a placeholder policy value and must be reviewed by ACC
  counsel before deployment; automatic expiry/deletion is not configured.
- The navigator uses local English/Kiswahili intent rules when no model key is
  configured. If `MODEL_API_KEY` is explicitly configured, it makes a server-
  side function/tool call to `MODEL_API_URL` (OpenAI-compatible Chat
  Completions; defaults to OpenAI) using `MODEL_NAME`. Names, contact details,
  national-ID-like numbers, and case references are masked before the request.
  Advocate names and case references needed for navigation are extracted
  locally and restored only in the response. A provider failure returns an
  error rather than silently pretending the model succeeded.
- The navigator can only return one of the allowlisted portal routes. It never
  submits complaints. Suggestions use the existing rule-based `triage()` and
  remain pending until an officer reviews them.
- Advocate verification searches local records only. Seed advocates are
  fictional and display `Unverified`; check the Law Society of Kenya register
  for authoritative current status.

## Configuration

| Variable | Default | Description |
|---|---|---|
| `API_HOST` | `127.0.0.1` | Bind address |
| `API_PORT` | `4000` | Listen port |
| `DATABASE_PATH` | `data/ulinzi.sqlite` | SQLite database file |
| `FILE_STORAGE_PATH` | `private-uploads` | Private uploaded-file directory |
| `API_CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated browser origins |
| `BOOTSTRAP_ADMIN_EMAIL` | unset | Create initial administrator when no account with that email exists |
| `BOOTSTRAP_ADMIN_PASSWORD` | unset | Initial password; minimum 14 characters |
| `BOOTSTRAP_ADMIN_NAME` | `ACC Administrator` | Initial administrator name |
| `MODEL_API_KEY` | unset | Opt in to server-side model tool calling |
| `MODEL_API_URL` | OpenAI Chat Completions URL | Compatible model endpoint |
| `MODEL_NAME` | `gpt-4o-mini` | Model name sent to the configured endpoint |
| `TRUST_PROXY` | `false` | Set `true` only behind a trusted reverse proxy |

The API does not include production email delivery, malware scanning, automated
retention deletion, external LSK data integration, or frontend data-store
migration. Review security, privacy, retention and deployment controls before
handling real complainant information.
