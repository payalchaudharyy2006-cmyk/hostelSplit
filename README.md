# Expense Splitter (IITR Hostel Edition)

A full-stack **Hostel Expense Sharing and Settlement** web application (codebase identifier: `HostelSplit`) built with React, Vite, Node.js, Express, and MongoDB Atlas — featuring integer-paise arithmetic, three expense splitting modes, role-based access control, and a **greedy debt-minimization settlement algorithm**.

---

## 1. Project Overview

Students living in hostels and shared apartments frequently split bills for Wi-Fi, groceries, water cans, electricity, auto rides, and outings. Tracking these expenses manually in spreadsheets or chat threads quickly leads to rounding errors, forgotten entries, confusion over who owes whom, and unnecessarily tangled back-and-forth repayments.

**Expense Splitter (IITR Hostel Edition)** replaces ad-hoc tracking with a single web application where roommates can create shared groups, record expenses with flexible splits, view exact individual balances in real time, and settle group debts using the fewest practical transfers.

---

## 2. Objectives

- Provide secure, account-based access with JWT authentication and bcrypt password hashing.
- Support shared group management with automatic creator membership and shareable invite codes.
- Eliminate floating-point rounding drift by performing **all money calculations in integer paise** (`1 INR = 100 paise`).
- Support **Equal**, **Exact Amount**, and **Percentage** expense splitting with fair largest-remainder distribution.
- Compute per-member and per-group balances accurately from expenses and completed settlements.
- Minimize inter-member repayments using a greedy minimum-cash-flow settlement algorithm.
- Maintain a synchronized, auditable database schema across six MongoDB collections.

---

## 3. Key Features

- **User Registration & Login:** Signup/login with input validation, duplicate-email prevention (`409`), bcrypt-hashed passwords, HS256 JWT sessions, persistent session restoration (`/api/auth/me`), logout, and protected routes.
- **Group Creation & Joining:** Create groups (`Hostel`, `Trip`, `Roommates`, `Other`) with automatic creator membership, invite members by email, or join via case-insensitive alphanumeric **invite code** (`POST /api/groups/join`). Duplicate memberships are blocked (`409`).
- **Equal Expense Splitting:** Select participating group members only (excluding non-participants) and split integer paise evenly with fair `+1` paisa remainder distribution.
- **Exact Amount Splitting:** Enter custom per-member ₹ shares (up to 2 decimal places); strictly validates that individual shares are non-negative and sum exactly to the total expense.
- **Percentage-Based Splitting:** Assign percentage shares per selected member; validates exact `100%` total using scaled integer precision (`10,000` units per `1%`) and distributes remainders using the largest-remainder method.
- **Expense History & Editing:** Browse expenses across all accessible groups, filter by group and date range (`startDate`/`endDate`), expand per-member shares, and allow authorized users (expense creator or group creator) to edit description, amount, payer, date, or split details while recalculating splits and balances. Former/deleted members remain preserved on historical records.
- **Individual Balance Calculation:** Computes each member's `totalPaid`, `totalShare`, `settlementPaid`, `settlementReceived`, and `netBalance` independently per group, plus pairwise user balances across groups.
- **Debtor & Creditor Identification:** Classifies every member as **Creditor** (`net > 0`), **Debtor** (`net < 0`), or **Settled** (`net = 0`).
- **Greedy Settlement Algorithm:** Matches largest debtor with largest creditor in integer paise to minimize total transfers (`≤ k − 1` for `k` active non-zero members), guaranteeing `total debtor payments === total creditor receipts`.
- **Settlement Recording & History:** Record settlements as **Completed** (immediate balance update, payment method, `settledDate`) or **Pending** (confirmed later via `PATCH /api/settlements/:id/settle`), with duplicate pending checks (`409`), excessive/stale-pending overpayment guards (`400`), and full history.

---

## 4. Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite 6, plain modular CSS (Navy Blue + White design system) |
| **Backend** | Node.js (`>=18`), Express 5, ES Modules (`"type": "module"`) |
| **Database** | MongoDB Atlas with Mongoose 9 |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`, HS256 pinned) + `bcryptjs` password hashing |
| **DSA Concepts** | Integer-paise fixed-point arithmetic, largest-remainder rounding, greedy minimum-cash-flow matching, hash-map ledger aggregation |
| **Deployment Targets** | Frontend: [Vercel](https://hostelsplit-frontend-sandy.vercel.app) · Backend: [Render](https://hostelsplit-backend-0p4i.onrender.com) · Database: MongoDB Atlas |

---

## 5. System Architecture

```mermaid
flowchart LR
    User["Hostel Member (Browser)"]
    FE["React + Vite Frontend\n(Pages, Components, api.js)"]
    Proxy["Vite /api Proxy (Dev)\nVITE_API_URL (Prod)"]
    API["Express 5 REST API\n(CORS, Auth, Error Middleware)"]
    Svc["Balance & Greedy DSA Service\n(balanceService.js)"]
    DB[("MongoDB Atlas\n6 Collections")]

    User --> FE
    FE --> Proxy
    Proxy --> API
    API --> Svc
    API --> DB
    Svc --> DB
```

- **Frontend (`frontend/`):** Communicates exclusively through `frontend/src/services/api.js`. Locally, requests use `/api` via Vite's proxy to `http://localhost:5000`. In production, `VITE_API_URL` points to the Render backend.
- **Backend (`backend/`):** Enforces `requireDb` (returns `503` if MongoDB is disconnected), HS256 JWT `protect` middleware (`401` on missing/invalid/expired tokens), group-level authorization (`findAccessibleGroup`), and centralized error handling (`CastError → 400`, duplicate key `11000 → 409`, `ValidationError → 400`).
- **Database Dual-Write:** `Group.members[]` and `Expense.splits[]` are preserved for backward compatibility while standalone `groupmembers` and `splits` collections are kept synchronized via optional MongoDB transactions (`runWithOptionalTransaction`) and rollback cleanup.

---

## 6. Database Design

Expense Splitter (IITR Hostel Edition) uses **six explicit MongoDB collections** managed via Mongoose schemas in `backend/src/models/`:

| Collection | Model | Key Fields | Key Indexes / Constraints |
| :--- | :--- | :--- | :--- |
| `users` | `User` | `fullName`, `email`, `password` (`select: false`), `roomLabel` | Unique `email`, `EMAIL_REGEX`, bcrypt pre-save hook |
| `groups` | `Group` | `name`, `description`, `category`, `initials`, `inviteCode`, `members[]`, `createdBy` | `{ createdBy: 1, createdAt: -1 }`, `{ 'members.email': 1 }`, unique sparse `inviteCode` |
| `groupmembers` | `GroupMember` | `groupId`, `userId`, `legacyMemberId`, `name`, `email`, `role` (`creator`/`member`) | Unique `{ groupId: 1, email: 1 }`, `{ email: 1, groupId: 1 }` |
| `expenses` | `Expense` | `description`, `amountPaise`, `amount`, `groupId`, `groupName`, `paidBy`, `date`, `splitType` (`equal`/`custom`/`percentage`), `splits[]`, `createdBy` | `{ groupId: 1, date: -1, createdAt: -1 }`, integer `amountPaise >= 1` |
| `splits` | `Split` | `expenseId`, `groupId`, `groupMemberId`, `memberId`, `userId`, `name`, `email`, `amountPaise`, `amount`, `percentage` | Unique `{ expenseId: 1, email: 1 }`, `{ groupId: 1, email: 1 }`, `{ groupMemberId: 1 }` |
| `settlements` | `Settlement` | `groupId`, `groupName`, `fromName`, `fromEmail`, `toName`, `toEmail`, `amountPaise`, `amount`, `status` (`pending`/`completed`), `date`, `settledDate`, `method`, `note`, `createdBy` | `{ groupId: 1, status: 1, createdAt: -1 }`, partial unique `unique_pending_settlement` |

An idempotent backfill script (`backend/src/scripts/syncNormalizedCollections.js`) checks for duplicates before syncing embedded arrays into `groupmembers` and `splits`.

---

## 7. Greedy Settlement Algorithm

Implemented in `backend/src/services/balanceService.js` (`optimizeSettlementsGreedy`):

1. **Compute Net Balances (Integer Paise):** For each member in a group:
   $$\text{netBalancePaise} = (\text{totalPaidPaise} - \text{totalSharePaise}) + (\text{settlementPaidPaise} - \text{settlementReceivedPaise})$$
2. **Partition Members:** Place `net > 0` into `creditors[]`, `net < 0` into `debtors[]` (stored as positive magnitude), and ignore `net === 0` (already settled).
3. **Greedy Matching Loop:** While both lists are non-empty:
   - Sort both descending by remaining integer paise (tie-breaking deterministically by `email`).
   - Match the largest debtor `d` with the largest creditor `c`.
   - Transfer `t = min(d.remainingPaise, c.remainingPaise)`.
   - Subtract `t` from both and remove whichever reaches `0`.
4. **Guarantees:** Zero floating-point drift, `sum(debtor payments) === sum(creditor receipts)`, and at most **`k − 1` transfers** for `k` active non-zero members.

### Numerical Example
Suppose net balances in a group are:
- **Aarav:** `+₹700` · **Bhavna:** `+₹300` · **Chirag:** `-₹500` · **Diya:** `-₹300` · **Eshan:** `-₹200` (naive pair count: `2 × 3 = 6`)

| Step | Largest Debtor | Largest Creditor | Transfer | Remaining Non-Zero Balances |
| :-: | :--- | :--- | :---: | :--- |
| 1 | Chirag (`-₹500`) | Aarav (`+₹700`) | **₹500** | Aarav `+₹200`, Bhavna `+₹300`, Diya `-₹300`, Eshan `-₹200` |
| 2 | Diya (`-₹300`) | Bhavna (`+₹300`) | **₹300** | Aarav `+₹200`, Eshan `-₹200` |
| 3 | Eshan (`-₹200`) | Aarav (`+₹200`) | **₹200** | All `₹0` (settled) |

**Result:** **3 transfers** (down from 6 naive transfers), total paid = total received = **₹1,000**.

### Complexity
- **Time Complexity:** `O(k² log k)` per group in the current sort-per-iteration implementation (where `k` is the number of non-zero members; negligible for typical hostel groups). Using two max-heaps would reduce this to `O(k log k)`.
- **Space Complexity:** `O(k)` for creditor/debtor arrays and at most `k − 1` output transfers.

---

## 8. Installation & Local Setup

### Prerequisites
- **Node.js** `>= 18.0.0` (developed on Node `v24.12.0`)
- **npm** (bundled with Node.js)
- A **MongoDB Atlas** cluster (or compatible MongoDB URI)

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env    # Fill in your real MONGODB_URI and JWT_SECRET
npm run dev             # Development (node --watch src/server.js)
# Production start:
npm start
```
- Runs at `http://localhost:5000`
- Health check: `GET http://localhost:5000/api/health`

### 2. Frontend Setup
In a second terminal:
```bash
cd frontend
npm install
npm run dev             # Vite dev server (proxies /api -> http://localhost:5000)
# Production build & preview:
npm run build
npm run preview
```
- Default dev URL: `http://localhost:5173` (Vite auto-selects the next free port if occupied)

---

## 9. Environment Variables

Configure locally in `backend/.env` (never commit `.env` files) or in your hosting dashboards. Safe templates are provided in `backend/.env.example` and `frontend/.env.example`.

| Scope | Variable Name | Description / Example Value |
| :--- | :--- | :--- |
| Backend | `NODE_ENV` | `development` locally, `production` on Render |
| Backend | `PORT` | Server port (default `5000`; auto-set by Render) |
| Backend | `CLIENT_URL` | Allowed frontend origin(s), comma-separated (e.g. `http://localhost:5173` or `https://<your-app>.vercel.app`) |
| Backend | `MONGODB_URI` | MongoDB Atlas connection string (`mongodb+srv://<username>:<password>@<cluster-url>/hostelsplit?...`) |
| Backend | `JWT_SECRET` | Strong random signing secret (placeholder values are rejected at runtime) |
| Backend | `JWT_EXPIRES_IN` | Token lifetime (default `7d`) |
| Frontend | `VITE_API_URL` | Optional locally (uses `/api` proxy); required on Vercel pointing to the Render backend URL |

---

## 10. Deployment

Deployment configuration files are prepared in the repository:
- **Backend (Render):** `render.yaml` (`rootDir: backend`, build: `npm install`, start: `npm start`, health check: `/api/health`).
- **Frontend (Vercel):** `frontend/vercel.json` (output: `dist`, SPA rewrite to `/index.html`, security headers).
- **Database:** MongoDB Atlas.

> **Deployment Status:** **Live.** The frontend is deployed on Vercel and the backend API is deployed on Render. The backend health endpoint is available at [ `/api/health` ](https://hostelsplit-backend-0p4i.onrender.com/api/health). Configure the production frontend to use the Render API URL through `VITE_API_URL`. The backend CORS configuration allows the deployed Vercel origin.

---

## 11. API Overview

All endpoints except `/api/health`, `/api/auth/signup`, and `/api/auth/login` require `Authorization: Bearer <token>`.

| Group | Method | Endpoint | Description |
| :--- | :---: | :--- | :--- |
| **Health** | `GET` | `/api/health` | Service status & database state |
| **Auth** | `POST` | `/api/auth/signup` | Register user account & return JWT |
| **Auth** | `POST` | `/api/auth/login` | Authenticate user & return JWT |
| **Auth** | `GET` | `/api/auth/me` | Restore authenticated user session |
| **Dashboard** | `GET` | `/api/dashboard` | Summary stats, recent activity, group summaries & settlement counts |
| **Groups** | `GET` | `/api/groups` | List accessible groups with net balances |
| **Groups** | `POST` | `/api/groups` | Create group (creator auto-added + invite code generated) |
| **Groups** | `POST` | `/api/groups/join` | Join group using alphanumeric `inviteCode` |
| **Groups** | `GET` | `/api/groups/:id` | Get single accessible group |
| **Groups** | `POST` | `/api/groups/:id/members` | Add member by name and email |
| **Groups** | `DELETE` | `/api/groups/:id/members/:memberId` | Remove member (creator or self only; historical splits preserved) |
| **Expenses** | `GET` | `/api/expenses` | List expenses (`?groupId=`, `?startDate=`, `?endDate=`) |
| **Expenses** | `POST` | `/api/expenses` | Create expense (`equal`, `custom`, or `percentage` split) |
| **Expenses** | `GET` | `/api/expenses/:id` | Get single accessible expense |
| **Expenses** | `PATCH` | `/api/expenses/:id` | Edit expense (creator or group creator only; recalculates splits & balances) |
| **Expenses** | `DELETE` | `/api/expenses/:id` | Delete expense & linked standalone `Split` records |
| **Balances** | `GET` | `/api/balances` | Pairwise user balances (`?status=all\|you-owe\|owes-you`, `?groupId=`) |
| **Settlements** | `GET` | `/api/settlements` | List settlements (`?status=all\|pending\|completed`, `?groupId=`) |
| **Settlements** | `POST` | `/api/settlements` | Record settlement (`status: 'pending'` or `'completed'`) |
| **Settlements** | `GET` | `/api/settlements/plan/:groupId` | Group member balance breakdown & greedy optimized settlement plan |
| **Settlements** | `GET` | `/api/settlements/:id` | Get single accessible settlement |
| **Settlements** | `PATCH` | `/api/settlements/:id/settle` | Confirm pending settlement (revalidated against live balances) |

---

## 12. Testing

Verified across **Phases 1–7** (all temporary test records cleaned up from Atlas after live checks):

- **Frontend Production Build:** `npm --prefix frontend run build` → **PASS** (`51 modules transformed`).
- **Backend Syntax Check:** `node --check` on all `backend/src/**/*.js` files → **PASS**.
- **Automated, In-Memory, Adversarial & Live Atlas Suites (108/108 PASS, 0 FAIL):**
  - Model schemas, email regex, indexes & idempotent migration (`verify_step1_models.mjs` 10/10, `verify_step2_email_migration.mjs` 5/5, `verify_phase4_final.mjs` 13/13).
  - Auth & group invite-code flows (`verify_login_fix.mjs` 6/6, `verify_auth_groups_invite.mjs` 7/7).
  - Equal, exact, and percentage splitting, `>2` decimal precision rejections, expense history filters & editing (`verify_expense_splitting.mjs` 12/12, `verify_percentage_history_edit.mjs` 10/10, `verify_phase5_e2e.mjs` 5/5).
  - Greedy settlement optimizer (incl. 50 randomized fuzz groups), stale-pending over-settlement guard, dashboard/settlements & full E2E flows (`verify_settlements_dashboard.mjs` 11/11, `verify_phase6_settlements.mjs` 8/8, `audit_phase6_independent.mjs` 5/5, `verify_e2e_http.mjs` 12/12).
  - Live MongoDB Atlas E2E (`verify_live_atlas_phase6.mjs` 4/4 — auto-cleaned) and production CORS config check (`verify_prod_config.mjs` 4/4).
- **Live Interactive Browser E2E:** Verified signup, session reload, group creation, equal/exact/percentage expense creation, `>2` decimal validation, expense editing, `BalancesPage`, `Record Payment` flow on `SettlementsPage`, mobile (`390×844`) layout, and logout/protected redirect against live backend and MongoDB Atlas. *(One transient Vite dev proxy `ECONNRESET` occurred on the initial signup attempt; retry succeeded with `201`.)*

---

## 13. Screenshots

> Screenshots have not been attached yet. Replace the placeholders below with actual captures after deployment or final demo capture.

| Screen | Placeholder |
| :--- | :--- |
| Login & Signup | `<!-- Add screenshot: docs/screenshots/auth.png -->` |
| Dashboard | `<!-- Add screenshot: docs/screenshots/dashboard.png -->` |
| My Groups & Invite Code | `<!-- Add screenshot: docs/screenshots/groups.png -->` |
| Add / Edit Expense (Equal / Exact / Percentage) | `<!-- Add screenshot: docs/screenshots/add-expense.png -->` |
| Balances & Greedy Settlement Plan | `<!-- Add screenshot: docs/screenshots/balances.png -->` |
| Settlements & Payment History | `<!-- Add screenshot: docs/screenshots/settlements.png -->` |

---

## 14. Future Scope

- Auth rate limiting and refresh-token / HttpOnly cookie session options.
- User profile & notification preferences (completing the `Settings` page).
- Two max-heap optimization (`O(k log k)`) for very large groups.
- Exportable PDF/CSV monthly hostel expense statements.
- Automated email or push reminders for pending settlements.
- Group edit/delete endpoints and automated CI test workflow.

---

## 15. Contributors & Acknowledgements

- **Student Project:** Hostel expense sharing and settlement application
- **Institution:** Indian Institute of Technology Roorkee
- **Department:** Production and Industrial Engineering
- Built with [React](https://react.dev/), [Vite](https://vite.dev/), [Express](https://expressjs.com/), [Mongoose](https://mongoosejs.com/), and [MongoDB Atlas](https://www.mongodb.com/atlas).
