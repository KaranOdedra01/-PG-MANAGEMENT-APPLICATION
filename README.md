# StayDesk — Smart PG & Co-Living OS (MERN + Gemini AI)

A full-stack PG (Paying Guest) and co-living operations platform built with **React 19**, **Vite 8**, **Tailwind CSS 3**, **Recharts**, **Node.js**, **Express.js 4**, **MongoDB (Mongoose 8 replica-set transactions)**, **Zod v3**, and optional **Google Gemini AI**.

---

## Features

- **Dashboard & Analytics**: Bento KPI grid, Recharts occupancy donut & revenue-vs-expense charts, quick actions, capped activity timeline, and tailored Admin, Staff, and Tenant views.
- **Rooms & Beds**: Floor-grouped inventory (`0..N`), `beds` subdocument as the single source of truth, automatic `available`/`occupied` transitions, manual `maintenance` guard, and cascading room renames.
- **Tenants & KYC**: Transactional onboarding/checkout (`withTransaction`), notice-period workflow, masked `idProofNumber` for staff, local initials avatars, slide-over details, and server-generated CSPRNG temp passwords with `mustChangePassword`.
- **Rent Ledger & Invoices**: Integer-paise `paidPaise` ledger (`payments[]`), admin-only manual payment & payment-proof approvals (self-approval blocked), cross-invoice UTR uniqueness checks, separated Charges vs Payments PDF receipts, UPI deep links (configured via Settings), and base64 proof screenshots excluded from list queries and validated by image magic bytes.
- **Expenses & Reports**: Timezone-aware (`PG_TIMEZONE`, default `Asia/Kolkata`) month boundaries, interactive Recharts category/monthly P&L breakdowns, capped financial queries, PDF report exports, and formula-injection-safe CSV exports.
- **Complaints & My Tasks**: Validated 6-status lifecycle (`open` → `assigned` → `in-progress` → `waiting-for-parts` → `resolved` → `closed`), numeric `priorityRank` sorting, optional cost tracking, and tenant confirm/reopen flows.
- **Notice Board, Mess & Visitors**: Audience-targeted announcements (`readCount` safe for tenants), 7-day mess menu with plan-aware attendance defaults & live headcount (admin/staff only), and gate visitor register with `PG_TIMEZONE`-aware late-night flags.
- **Notifications & Outbox**: Durable transactional outbox (`server/src/models/Outbox.js`) with lease locks, exponential backoff, dead-letter cap (10 attempts), background retry worker, and server-side paginated Notification inbox synced across the navbar.
- **Settings & Access Control**: Strict Zod `.strict()` settings covering property identity, UPI & billing defaults, 24h gate/visiting/silent hours, WiFi, emergency directory, and house rules.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 3 (StayDesk semantic CSS tokens, light/dark mode), Recharts, Lucide Icons, Axios, React Router DOM 7, jsPDF, jspdf-autotable |
| **Backend** | Node.js 18+, Express 4, Mongoose 8, JWT, bcryptjs, Helmet, Express Rate Limit, Morgan |
| **Database** | MongoDB Replica Set (required for multi-document transactions & outbox) |
| **Validation** | Zod v3 (`.strict()` payloads, ID params, calendar date & safe image checks) |
| **AI** | Optional Google Gemini (`@google/generative-ai`) with `REMOTE_AI_ENABLED` gate and local account-query privacy boundary |
| **Testing** | Node Native Test Runner (`node:test`), Supertest, `mongodb-memory-server-core`, Playwright (browser smoke + PDF/CSV exports) |

---

## Project Structure

```text
pg-management-system/
├── api/index.js                  # Vercel serverless entrypoint (imports server/src/server.js)
├── client/                       # React 19 + Vite + Tailwind StayDesk frontend
│   └── src/
│       ├── api/                  # Axios client & pagination helpers
│       ├── components/           # App shell (Layout, Sidebar, Navbar) & ui/ primitives
│       ├── config/brand.js       # StayDesk brand & en-IN / PG_TIMEZONE formatters
│       ├── context/              # Auth, Theme, Settings, Toast, Notifications
│       ├── features/             # Decomposed modules (invoices/, tenants/, complaints/)
│       ├── pages/                # 19 route views
│       └── utils/                # cn, CSV formula-safe export
├── server/                       # Express API & MongoDB layer
│   ├── src/
│   │   ├── config/               # env.js, db.js
│   │   ├── controllers/          # 14 domain controllers
│   │   ├── middleware/           # authMiddleware.js, validate.js
│   │   ├── models/               # 13 Mongoose schemas (incl. Outbox.js)
│   │   ├── routes/               # 14 REST routers
│   │   ├── utils/                # billing, outbox, storage, reconcile, readiness, seed, sanitize
│   │   └── validators/           # Zod schemas
│   ├── backup-windows.js         # DPAPI-encrypted v2 gzip+SHA-256 backup tool (reads v1 & v2)
│   ├── prepare-db.js             # Pre-cutover DB readiness & migration check
│   ├── check-records.js          # Read-only reconciliation CLI
│   └── tests/                    # Unit, security, validation & Phase 4 hardening suites
├── release-check.mjs             # Readiness, isolation, uniqueness & outage checks
├── system-check.mjs              # End-to-end API, concurrency & Playwright browser checks
└── verify-backup.mjs             # Isolated restore + reconciliation verification
```

> **Dual-Manifest Deployment Note**: Root `package.json` intentionally mirrors `server/package.json` runtime dependencies because Vercel installs at the repo root (`npm ci --omit=dev` for `api/index.js`) while Render installs inside `server/` (`rootDir: server`). `server/tests/phase4_hardening.test.js` automatically verifies version parity between both manifests.

---

## Getting Started

1. **Install dependencies** (frontend, backend, and root tooling):
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
2. **Configure environment**: copy `server/.env.example` to `server/.env` and set `MONGO_URI` (replica set required for transactions) and a 32+ char `JWT_SECRET`.
   - `PG_TIMEZONE` defaults to `Asia/Kolkata`.
   - `REMOTE_AI_ENABLED=false` keeps AI queries strictly local until you supply `GEMINI_API_KEY` and opt in.
   - `PAYMENT_PROOF_STORAGE=inline` (default, MongoDB, stripped from list APIs) or `local` (writes content-addressed files outside webroot under `PAYMENT_PROOF_DIR`).
3. **Seed local demo data** (refuses hosted/production and non-local URIs unless `ALLOW_DESTRUCTIVE_SEED=true`):
   ```bash
   npm run seed
   ```
4. **Start dev servers**:
   ```bash
   npm run server:dev   # http://localhost:5000
   npm run client       # http://localhost:5173
   ```

---

## Verification & Ops Commands

```bash
npm --prefix client run lint   # Oxlint check
npm run build                  # Vite production build
npm test                       # Server unit, security, validation & parity tests
npm run test:release           # Release readiness, migrations, outage redaction
npm run test:system            # Build + full API/concurrency + Playwright browser E2E
npm run check:records          # Read-only MongoDB integrity reconciliation
npm run check:target           # Validate cutover DB readiness (dry run)
npm run backup:windows         # Create DPAPI-encrypted v2 backup (Windows)
node verify-backup.mjs <file>  # Isolated restore & reconciliation (exits non-zero on flags)
```

---

## Security Highlights

- Global JSON body limit lowered to `1mb`; upload-capable `/api/invoices` and `/api/complaints` routes allow `6mb`.
- Uploaded payment proof images validated against real PNG/JPEG/WebP magic bytes and a 4 MB decoded byte limit.
- Rate limiters protect `/api/auth/login`, `/api/auth/register`, `/api/auth/change-password`, and all `/api/ai/*` routes.
- Admin-only payment proof review and manual payment recording with `submittedBy` self-approval guard.
- Demo accounts are returned only when `DEMO_MODE=true`; no demo passwords are hardcoded in the client bundle.
- CSV exports neutralize formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).

---

## License

MIT
