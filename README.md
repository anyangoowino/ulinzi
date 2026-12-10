# ULINZI

Case management for complaints against advocates in Kenya. Members of the public submit and track complaints; officers review, assign, investigate and audit them.

> Independent prototype. Not affiliated with or endorsed by the Advocates Complaints Commission. All records are sample data.

## Status

| Area | State |
|---|---|
| Public site: home, 5-step complaint form, private tracking | Built |
| Staff sign-in with roles | Built (local accounts) |
| Staff dashboard, case queue, case workspace | In progress |
| Advocate profiles, case clocks, administration | In progress |
| Data service (API, SQLite, sessions, files) | Backend API implemented; frontend store remains local demo data |
| AI triage service | Rule-based; optional privacy-redacted model tool calling for the navigator |

## What makes it different

- **Careful advocate matching.** Many Kenyans share similar names, so a name alone never links complaints. A practising/LSK number confirms a match, a similar name plus the same firm or town gives a probable match, and a name alone creates a record flagged for an officer to compare.
- **Case clocks.** Each stage has a deadline, with due-soon, overdue and paused states and an audit entry for every change.
- **Fair by design.** A complaint is shown as an allegation, never a finding. Triage suggestions are always reviewed by an officer.
- **Private tracking.** Complainants need a reference and a private code. The tracking view returns public fields only.

## Run it

Requires Node 20.19+ or 22.12+.

```bash
npm install
npm run dev      # http://localhost:5173
npm run api      # API at http://127.0.0.1:4000 (configure .env first)
npm run test:api # navigator routing tests
npm run build    # type-check and production build
npm run lint
```

See [docs/BACKEND.md](docs/BACKEND.md) for API routes, bootstrap administrator
setup, environment variables, security boundaries, and current limitations.
The Vite dev server proxies `/api` to the backend; the existing browser-local
case store has not yet been migrated to call it.

Staff workspace (`/#/staff`), local accounts, password `Ulinzi#2026` for all:

| Email | Role |
|---|---|
| kamau@ulinzi.example | Review officer |
| njeri@ulinzi.example | Supervisor |
| otieno@ulinzi.example | Administrator |
| hassan@ulinzi.example | Read-only auditor |

## Project structure

```
src/
  main.tsx                 app entry: router + data store
  App.tsx                  route map
  index.css                colour tokens and fonts (60/30/10 palette)
  types/index.ts           data shapes: the contract for the backend
  lib/constants.ts         statuses, categories, clock targets, roles
  lib/caseClock.ts         deadline maths
  lib/match.ts             advocate matching rules
  lib/triage.ts            triage suggestions (rule-based)
  data/seed.ts             sample records
  data/staff.ts            local staff accounts
  store/CaseStore.tsx      state and actions (each action = one API call later)
  components/              shared UI and layouts
  pages/                   screens
docs/BACKEND.md            API proposal and rules for the data service
```

## Working on the project

- `main` always builds. Work on a branch (`feature/...`, `backend/...`) and open a pull request.
- Commit messages: `feat: ...`, `fix: ...`, `docs: ...`.
- Do not commit secrets. Keep keys in `.env` files (see `.env.example`).uhgfgfuytrtd