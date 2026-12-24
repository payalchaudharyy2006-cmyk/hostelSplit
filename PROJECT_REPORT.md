# Expense Splitter (IITR Hostel Edition) — Hostel Expense Sharing and Settlement Web Application

---

## 1. Cover Page

| Field | Details |
| :--- | :--- |
| **Project Title** | Expense Splitter (IITR Hostel Edition) |
| **Student Name** | Payal . |
| **Roll Number** | 25119032 |
| **Department** | Production and Industrial Engineering |
| **Institution** | Indian Institute of Technology Roorkee |
| **Academic Year** | 2026–27 |
| **Project Guide** | Not Applicable |
| **Submission Date** | `[Enter Submission Date]` |

---

## 2. Abstract

**Expense Splitter (IITR Hostel Edition)** (repository/codebase identifier: `HostelSplit`) is a full-stack web application designed to eliminate manual friction, rounding errors, and excessive repayment transfers when students share hostel living expenses. Developed with **React**, **Vite**, **Node.js**, **Express 5**, and **MongoDB Atlas**, the platform enables authenticated roommates to organize groups (with invite-code joining), record shared expenses using **Equal**, **Exact Amount**, or **Percentage** splitting, edit historical expenses safely, and track accurate balances. All financial calculations operate strictly in **integer paise** (`1 INR = 100 paise`) to prevent IEEE-754 floating-point drift. To simplify repayments, Expense Splitter (IITR Hostel Edition) implements a **greedy minimum-cash-flow settlement algorithm** that matches the largest debtor with the largest creditor, guaranteeing that total debtor payments equal total creditor receipts in at most `k − 1` transfers for `k` active participants. Comprehensive automated, in-memory, adversarial fuzz, live MongoDB Atlas, and interactive browser tests verify core correctness and data isolation.

---

## 3. Introduction

Shared hostel accommodation involves recurring collective spending: broadband bills, drinking water cans, groceries, cooking gas, electricity, snacks, and group outings. In practice, one roommate pays upfront on behalf of others, and reimbursements are tracked informally in messaging apps or paper notebooks. As the number of expenses and participants grows, determining who owes whom — and settling up without dozens of small circular transfers — becomes error-prone and time-consuming.

Expense Splitter (IITR Hostel Edition) addresses this everyday problem by combining clean SaaS-style usability with reliable backend engineering, strict validation, normalized MongoDB storage, and a deterministic Data Structures and Algorithms (DSA) settlement optimizer.

---

## 4. Problem Statement

Manual hostel expense tracking suffers from four concrete failures:

1. **Fragmented Records:** Bills are scattered across chat messages, receipts, and personal memory, causing missed or disputed entries.
2. **Rounding & Precision Errors:** Dividing uneven amounts (e.g., `₹100` among `3` roommates) or floating-point values in naive software introduces missing or extra paise.
3. **Inflexible Splits:** Real expenses are not always equal — sometimes only a subset of roommates participates, or shares must be allocated by exact rupee amounts or percentages.
4. **Inefficient Settlements:** Pairwise repayments create redundant transfers (e.g., A pays B, B pays C, C pays A) instead of consolidating debts into a minimal set of net transfers.

---

## 5. Project Objectives

1. Build a responsive, accessible web application with secure user authentication (`bcrypt` + `HS256` JWT).
2. Enable collaborative group creation, member management, and secure invite-code joining with duplicate prevention.
3. Support three exact splitting modes — **Equal**, **Exact Amount**, and **Percentage** — with subset participant selection and integer-paise rounding.
4. Maintain auditable expense history with group/date filtering and authorized expense editing that recalculates splits and balances automatically.
5. Implement independent per-group balance calculation (`totalPaid − totalShare + settlementAdj`) and creditor/debtor/settled classification.
6. Implement and verify a greedy settlement optimizer minimizing the number of repayment transactions.
7. Ensure group-level authorization, data isolation, and dual-write persistence across six MongoDB collections.

---

## 6. Existing System and Proposed System

| Aspect | Existing Manual / Informal System | Proposed System (Expense Splitter — IITR Hostel Edition) |
| :--- | :--- | :--- |
| **Expense Recording** | Chat notes, paper lists, ad-hoc spreadsheets | Structured web form with server-side validation & MongoDB persistence |
| **Splitting Modes** | Manual division with calculator | Equal (subset), Exact Amount, and Percentage with live preview |
| **Decimal Accuracy** | Frequent rounding drift (`33.33 × 3 = 99.99`) | Exact integer-paise math with fair remainder distribution |
| **Editing Past Bills** | Manual recalculation across every cell | Authorized edit recalculates embedded + standalone `Split` docs & balances |
| **Repayments** | Redundant pairwise transfers | Greedy algorithm consolidates into `≤ k − 1` optimized transfers |
| **Access Control** | Anyone can edit shared sheets | JWT auth, creator permissions, outsider isolation (`404`) |

---

## 7. Functional and Non-Functional Requirements

### Functional Requirements
- **FR1 — Authentication:** Register, log in, log out, persist session across reloads (`/api/auth/me`), and protect private routes.
- **FR2 — Group Management:** Create groups (`Hostel`, `Trip`, `Roommates`, `Other`), auto-add creator, add members by email, join via invite code, and enforce creator/self-only member removal.
- **FR3 — Expense Splitting:** Add expenses in `equal`, `custom` (exact amount), or `percentage` modes for any non-empty subset of group members.
- **FR4 — Expense History & Editing:** Filter expenses by group and date range, inspect individual member shares, and allow creators/group creators to edit or delete expenses while preserving former members.
- **FR5 — Balances & Settlement Plan:** Display per-member `totalPaid`, `totalShare`, settlement adjustment, net balance, role (`Creditor` / `Debtor` / `Settled`), pairwise balances, and optimized greedy transfers.
- **FR6 — Settlement Recording:** Record settlements as `pending` or `completed`, confirm pending settlements with live balance revalidation, prevent duplicates (`409`) and overpayments (`400`), and store history with method and timestamps.

### Non-Functional Requirements
- **NFR1 — Accuracy:** Zero floating-point drift using integer paise and scaled integer percentages (`10,000` units per `1%`).
- **NFR2 — Security:** Password hashing (`bcryptjs`, 10 salt rounds), pinned `HS256` JWT verification, `x-powered-by` disabled, comma-separated CORS allow-list, no hardcoded secrets, and outsider resource enumeration protection (`404`).
- **NFR3 — Usability & Responsiveness:** Consistent Navy Blue (`#142B4A`) + White light theme, loading/empty/error states, clear validation messages, and responsive desktop/tablet/mobile layouts (`390×844` verified with no page-level overflow).
- **NFR4 — Compatibility & Reliability:** Additive dual-write schema preserving Phase 3 embedded arrays alongside normalized collections, optional MongoDB transactions (`runWithOptionalTransaction`), and best-effort rollback when transactions are unavailable.
- **NFR5 — Maintainability:** Modular MVC-like backend structure, reusable React components, centralized Express error handling, and clean `.env.example` templates.

---

## 8. Technology Stack and Justification

| Component | Choice | Justification |
| :--- | :--- | :--- |
| **Frontend** | React 19 + Vite 6 + Modular CSS | Fast HMR, lightweight production bundles (`~345 kB` JS), clean component reuse without heavy UI framework lock-in |
| **Backend** | Node.js `>=18` + Express 5 (ESM) | Non-blocking I/O, unified JavaScript stack across client/server, explicit middleware pipeline |
| **Database** | MongoDB Atlas + Mongoose 9 | Managed cloud database, flexible document embedding for fast reads paired with normalized collections for integrity |
| **Auth** | `jsonwebtoken` (`HS256`) + `bcryptjs` | Stateless, scalable API authentication paired with salted adaptive password hashing |
| **Deployment** | Vercel (FE) + Render (BE) + Atlas (DB) | Zero-ops Git-integrated hosting with environment-variable secret management and free-tier availability |

---

## 9. System Architecture

```mermaid
flowchart TB
    subgraph Client["Client Tier (Browser)"]
        UI["React 19 SPA\nLogin | Signup | Dashboard | Groups\nAdd/Edit Expense | Expenses | Balances | Settlements"]
        APIClient["services/api.js\n(Bearer JWT + Error Normalization)"]
        UI --> APIClient
    end

    subgraph Server["Application Tier (Node.js + Express 5)"]
        MW["Middleware\nCORS Allow-List | JSON (1MB) | requireDb | protect (HS256)"]
        Routes["REST Routers\n/auth | /dashboard | /groups | /expenses | /balances | /settlements"]
        Controllers["Controllers\nValidation | Authorization | Dual-Write Sync"]
        Services["balanceService.js\nLedger Aggregation | Greedy Optimizer"]
        Err["Central Error Handler\n(CastError, 11000, ValidationError, JWT)"]

        MW --> Routes --> Controllers
        Controllers --> Services
        Controllers --> Err
    end

    subgraph Data["Data Tier (MongoDB Atlas)"]
        C1[("users")]
        C2[("groups")]
        C3[("groupmembers")]
        C4[("expenses")]
        C5[("splits")]
        C6[("settlements")]
    end

    APIClient -->|"HTTPS / JSON (Vite /api proxy in dev)"| MW
    Controllers --> C1 & C2 & C3 & C4 & C5 & C6
    Services --> C2 & C4 & C6
```

---

## 10. Use Case Description

| Actor | Use Case | Outcome |
| :--- | :--- | :--- |
| Guest | Sign up / Log in | Account created or verified; JWT returned and stored |
| Member | Restore session / Log out | `/api/auth/me` restores user on reload; logout clears token & redirects |
| Member | Create group / Join via invite code | Group saved with creator in `groups` + `groupmembers` and unique `inviteCode` |
| Group Creator | Add / Remove member | Synchronizes `Group.members[]` and `groupmembers`; historical splits stay intact |
| Member | Add expense (Equal / Exact / Percentage) | Validates inputs in integer paise; dual-writes `Expense` and `Split` records |
| Expense / Group Creator | Edit / Delete expense | Recalculates splits & balances or cascades `Split.deleteMany` |
| Member | View history, filters, balances & plan | Scoped strictly to accessible groups; displays greedy optimized transfers |
| Member | Record / Confirm settlement | Validates against live balances, records history, and updates balances |

---

## 11. Database Design and ER Diagram

Expense Splitter (IITR Hostel Edition) uses **six explicit MongoDB collections** with additive dual-write compatibility (`Group.members[]` + `groupmembers`, and `Expense.splits[]` + `splits`):

```mermaid
erDiagram
    USERS ||--o{ GROUPS : "creates (createdBy)"
    USERS ||--o{ GROUPMEMBERS : "linked user (userId)"
    USERS ||--o{ EXPENSES : "creates (createdBy)"
    USERS ||--o{ SETTLEMENTS : "records (createdBy)"
    GROUPS ||--|{ GROUPMEMBERS : "has members (groupId)"
    GROUPS ||--o{ EXPENSES : "contains (groupId)"
    GROUPS ||--o{ SETTLEMENTS : "tracks (groupId)"
    EXPENSES ||--|{ SPLITS : "broken into (expenseId)"
    GROUPMEMBERS ||--o{ SPLITS : "assigned share (groupMemberId)"

    USERS {
        ObjectId _id PK
        string fullName
        string email UK
        string password "bcrypt hash, select:false"
        string roomLabel
    }
    GROUPS {
        ObjectId _id PK
        string name
        string category "Hostel|Trip|Roommates|Other"
        string inviteCode UK "sparse uppercase hex"
        array members "embedded Phase 3 compatibility"
        ObjectId createdBy FK
    }
    GROUPMEMBERS {
        ObjectId _id PK
        ObjectId groupId FK
        ObjectId userId FK
        string legacyMemberId
        string name
        string email
        string role "creator|member"
    }
    EXPENSES {
        ObjectId _id PK
        string description
        int amountPaise
        number amount
        ObjectId groupId FK
        object paidBy
        date date
        string splitType "equal|custom|percentage"
        array splits "embedded Phase 3 compatibility"
        ObjectId createdBy FK
    }
    SPLITS {
        ObjectId _id PK
        ObjectId expenseId FK
        ObjectId groupId FK
        ObjectId groupMemberId FK
        string memberId
        string name
        string email
        int amountPaise
        number amount
        number percentage "nullable"
    }
    SETTLEMENTS {
        ObjectId _id PK
        ObjectId groupId FK
        string fromEmail
        string toEmail
        int amountPaise
        number amount
        string status "pending|completed"
        date settledDate
        string method
        string note
    }
```

### Key Unique & Compound Indexes
- `users`: unique `email`
- `groups`: `{ createdBy: 1, createdAt: -1 }`, `{ 'members.email': 1 }`, unique sparse `inviteCode`
- `groupmembers`: unique `{ groupId: 1, email: 1 }`, `{ email: 1, groupId: 1 }`
- `expenses`: `{ groupId: 1, date: -1, createdAt: -1 }`
- `splits`: unique `{ expenseId: 1, email: 1 }`, `{ groupId: 1, email: 1 }`, `{ groupMemberId: 1 }`
- `settlements`: `{ groupId: 1, status: 1, createdAt: -1 }`, partial unique `unique_pending_settlement` on `{ groupId, fromEmail, toEmail, amountPaise }` where `status: 'pending'`

Migration utility `backend/src/scripts/syncNormalizedCollections.js` performs duplicate detection prior to index builds and idempotently backfills normalized collections using upserts.

---

## 12. API and Backend Design

All backend routes are mounted under `/api` in `backend/src/app.js`:

| Module | Method & Path | Auth | Responsibility |
| :--- | :--- | :---: | :--- |
| Health | `GET /api/health` | Public | Returns `{ status, service, database, timestamp }` |
| Auth | `POST /api/auth/signup` | Public | Validates inputs, blocks duplicate email (`409`), hashes password, issues JWT |
| Auth | `POST /api/auth/login` | Public | Validates string password before `bcrypt.compare` (`400`/`401`), issues JWT |
| Auth | `GET /api/auth/me` | JWT | Returns current user safe profile |
| Dashboard | `GET /api/dashboard` | JWT | Aggregated net/owe/owed stats, recent 5 expenses, groups & settlement counts |
| Groups | `GET /api/groups` | JWT | Lists accessible groups with net balances |
| Groups | `POST /api/groups` | JWT | Creates group, auto-adds creator, generates unique `inviteCode` |
| Groups | `POST /api/groups/join` | JWT | Joins group by `inviteCode` (case-insensitive), blocks duplicate (`409`) |
| Groups | `GET /api/groups/:id` | JWT | Single group details (outsider → `404`) |
| Groups | `POST /api/groups/:id/members` | JWT | Adds member to embedded + standalone `groupmembers` |
| Groups | `DELETE /api/groups/:id/members/:memberId` | JWT | Creator or self removal (`403` otherwise); keeps historical splits |
| Expenses | `GET /api/expenses` | JWT | Supports `?groupId=`, `?startDate=`, `?endDate=`; includes `canEdit` |
| Expenses | `POST /api/expenses` | JWT | Creates `equal`/`custom`/`percentage` expense & syncs `Split` docs |
| Expenses | `GET /api/expenses/:id` | JWT | Single expense (outsider → `404`, invalid ID → `400`) |
| Expenses | `PATCH /api/expenses/:id` | JWT | Updates expense & recalculates `Split` docs (creator/group creator only) |
| Expenses | `DELETE /api/expenses/:id` | JWT | Deletes expense and linked `Split` docs |
| Balances | `GET /api/balances` | JWT | Pairwise balances (`?status=all\|you-owe\|owes-you`, `?groupId=`) |
| Settlements | `GET /api/settlements` | JWT | Settlement history & summary (`?status=`, `?groupId=`) |
| Settlements | `POST /api/settlements` | JWT | Records `pending` or `completed` settlement with live balance validation |
| Settlements | `GET /api/settlements/plan/:groupId` | JWT | Per-member balances, creditors/debtors/settled & greedy plan |
| Settlements | `GET /api/settlements/:id` | JWT | Single settlement details |
| Settlements | `PATCH /api/settlements/:id/settle` | JWT | Marks pending settlement completed after live balance revalidation |

---

## 13. Frontend Design and Main Modules

- **Design System (`frontend/src/styles/tokens.css`):** Navy Blue primary (`#142B4A`), secondary blue (`#244B73`), light page background (`#F4F7FB`), white cards (`#FFFFFF`), semantic success (`#16A477`), warning (`#E5A23B`), and error (`#DC6262`).
- **Pages (`frontend/src/pages/`):**
  - `LoginPage.jsx` & `SignupPage.jsx` — Auth forms with validation and password visibility toggle.
  - `DashboardPage.jsx` — Summary cards, recent expenses, group cards, settlement summary, quick actions.
  - `CreateGroupPage.jsx` — Create groups with optional initial members; paired with Add Member & Join Group modals in `App.jsx`.
  - `AddExpensePage.jsx` — Dual-mode create/edit form supporting Equal, Exact Amount, and Percentage splitting, member participation checkboxes, live share preview, and former-member preservation.
  - `ExpensesPage.jsx` — Expense history with Group and Date range filters, split-type badges, expandable member share panels, authorized Edit buttons, and loading/empty/error states.
  - `BalancesPage.jsx` — Overview cards, **Group Balance Breakdown & Settlement Plan** panel, role badges, optimized transfer cards with **Record Payment**, and filterable pairwise balances.
  - `SettlementsPage.jsx` — Summary cards, **Optimized Settlement Plan**, Create/Record Settlement modal (`Completed` / `Pending`, payment method), confirmation modal, and filterable history.

---

## 14. Expense Splitting Methodology

All calculations enforce `≤ 2` decimal places (`hasMoreThanTwoDecimals` rejects values like `10.123` or `'10.000'` with HTTP `400`) and convert amounts to **integer paise**:

1. **Equal Split (`splitType: 'equal'`):**
   - Given `totalPaise` and `m` selected participants:
     $$\text{basePaise} = \left\lfloor \frac{\text{totalPaise}}{m} \right\rfloor, \quad \text{remainder} = \text{totalPaise} - \text{basePaise} \times m$$
   - The first `remainder` participants receive `basePaise + 1`; the rest receive `basePaise`.
   - Example: `₹100.00` (`10000` paise) among `3` members → **`3334`, `3333`, `3333` paise** (sum = `10000`).
2. **Exact Amount Split (`splitType: 'custom'`):**
   - Each selected member receives an explicit non-negative rupee share (`≤ 2` decimals).
   - Strictly rejected with HTTP `400` if any member is duplicated/unknown or if `sum(sharePaise) !== totalPaise`.
3. **Percentage Split (`splitType: 'percentage'`):**
   - Uses scaled integers (`PERCENT_SCALE = 10000`, so `100% = 1,000,000`).
   - Validates each percentage is finite, in `[0, 100]`, non-duplicate, and that total equals exactly `100%`.
   - Computes `basePaise = floor((totalPaise × scaledPct) / 1,000,000)` and allocates remaining paise using the **largest-remainder method** (only once percentages sum to `100%`, preventing bogus `₹0.01` previews on blank inputs).
   - Example: `₹100.01` (`10001` paise) at `33.33%`, `33.33%`, `33.34%` → exact sum **`10001` paise**.

---

## 15. DSA Implementation

### Settlement Workflow

```mermaid
flowchart TD
    A["Load Group Expenses & Completed Settlements"] --> B["Aggregate Per-Member Ledger (Hash Map, Integer Paise)"]
    B --> C["net = (totalPaid - totalShare) + (settlementPaid - settlementReceived)"]
    C --> D["Partition into Creditors (>0), Debtors (<0), Settled (=0)"]
    D --> E{"Both Creditors & Debtors non-empty?"}
    E -- No --> F["Return Optimized Settlement Plan"]
    E -- Yes --> G["Sort both descending by remainingPaise (tie-break: email)"]
    G --> H["Match largest debtor d with largest creditor c"]
    H --> I["transfer = min(d.remainingPaise, c.remainingPaise)"]
    I --> J["Record transfer (d -> c, transfer) & deduct from both"]
    J --> K["Remove any party whose remainingPaise == 0"]
    K --> E
```

### Step-by-Step Numerical Example
Consider 5 roommates with post-expense net balances:
- **Aarav:** `+₹700` · **Bhavna:** `+₹300` · **Chirag:** `-₹500` · **Diya:** `-₹300` · **Eshan:** `-₹200`
- Naive settlement (every debtor pays every creditor): up to `2 × 3 = 6` transfers.
- **Greedy execution:**
  1. Match Chirag (`-₹500`) → Aarav (`+₹700`): transfer **₹500**. Remaining: Aarav `+₹200`, Bhavna `+₹300`, Diya `-₹300`, Eshan `-₹200`.
  2. Match Diya (`-₹300`) → Bhavna (`+₹300`): transfer **₹300**. Remaining: Aarav `+₹200`, Eshan `-₹200`.
  3. Match Eshan (`-₹200`) → Aarav (`+₹200`): transfer **₹200**. Remaining: all `₹0`.
- **Outcome:** **3 transfers** (50% reduction vs. naive `6`), total paid = total received = **₹1,000**.

### Time and Space Complexity
- **Ledger Aggregation:** `O(E · m + S)` where `E` = expenses, `m` = avg splits per expense, `S` = completed settlements.
- **Greedy Settlement Optimizer:** `O(k² log k)` (sort-per-iteration implementation) where `k` = active non-zero members. (Optimal heap variant would be `O(k log k)`.)
- **Space Complexity:** `O(n + k)` for member balance map and `≤ k − 1` output transfers.

---

## 16. Security and Validation

- **Password Security:** `bcryptjs` hashing with salt rounds `10`; `password` field has `select: false` and non-string login passwords are rejected (`400`) before `bcrypt.compare`.
- **Token Security:** `HS256` algorithm explicitly pinned on `jwt.verify`; missing or placeholder `JWT_SECRET` throws HTTP `500`.
- **Authorization & Isolation:** Group queries always scope to `{ createdBy: req.user._id }` or `{ 'members.email': userEmail }`. Outsiders receive `404` (preventing ID enumeration). Only expense/group creators can edit or delete expenses (`403` otherwise). Only creators or the member themselves can remove a member (`403` otherwise).
- **Financial Integrity:** Integer-paise math, strict `≤ 2` decimal validation (`400`), exact split sum checks (`400`), duplicate pending settlement prevention (`409` + partial unique MongoDB index), and **live balance revalidation** on both direct completed settlements and pending-settlement confirmations (blocking stale overpayments).
- **CORS & Headers:** Strict comma-separated origin allow-list in `CLIENT_URL` (trailing slashes normalized, disallowed origins → `403`), `x-powered-by` disabled, and security headers configured in `frontend/vercel.json`.
- **Secret Hygiene:** Zero hardcoded secrets in source code; `.env` excluded by `.gitignore`.

---

## 17. Testing Methodology and Actual Results

Testing combined four complementary layers:

1. **Automated Unit / Model / Schema Tests (in-memory Mongoose validation):**
   - `verify_step1_models.mjs`: **10/10 PASS**
   - `verify_step2_email_migration.mjs`: **5/5 PASS**
   - `verify_phase4_final.mjs`: **13/13 PASS**
2. **Automated In-Memory HTTP & Adversarial DSA Tests:**
   - `verify_login_fix.mjs`: **6/6 PASS**
   - `verify_auth_groups_invite.mjs`: **7/7 PASS**
   - `verify_expense_splitting.mjs`: **12/12 PASS** (incl. `>2` decimal rejections & IEEE-754 acceptance)
   - `verify_percentage_history_edit.mjs`: **10/10 PASS** (incl. blank `%` `0`-preview regression & former-member edits)
   - `verify_settlements_dashboard.mjs`: **11/11 PASS**
   - `verify_phase6_settlements.mjs`: **8/8 PASS**
   - `audit_phase6_independent.mjs`: **5/5 PASS** (incl. **50 randomized fuzz groups** & stale-pending guard)
   - `verify_e2e_http.mjs`: **12/12 PASS** (incl. pairwise settlement regression)
   - `verify_phase5_e2e.mjs`: **5/5 PASS**
   - `verify_prod_config.mjs`: **4/4 PASS** (CORS allow-list, trailing slash, `403`, `x-powered-by`)
3. **Live MongoDB Atlas End-to-End Test:**
   - `verify_live_atlas_phase6.mjs`: **4/4 PASS** (verified real Atlas persistence across all 6 collections; all test documents deleted afterward).
4. **Live Interactive Browser End-to-End Test (`http://localhost:5177` → `http://localhost:5000` → Atlas):**
   - Verified Signup, session persistence on reload, Create Group (`Phase7 Hostel`), Equal/Exact/Percentage expenses, `100.123` validation rejection, Expense Edit (`₹200 → ₹400`), `BalancesPage`, `Record Payment` (`₹250`, `UPI`, `Completed`), plan update (`₹350 → ₹100`), mobile (`390×844`) layout, and Logout/redirect. Test records cleaned up afterward.
   - One transient Vite dev proxy `ECONNRESET` occurred on the initial signup attempt (retry succeeded with `201`); zero browser console errors.
5. **Production Build Verification:**
   - `npm --prefix frontend run build` → **PASS** (`51 modules transformed`).
   - `VITE_API_URL` build injection check → **PASS**.

**Summary:** **112/112 automated/in-memory/Atlas/config checks passed** (108 Phase 1–7 functional tests + 4 production CORS checks), plus live browser verification and clean production build.

---

## 18. Deployment Architecture and Status

- **Backend:** Render Web Service (`render.yaml`, `rootDir: backend`, `npm install`, `npm start`, health check `/api/health`).
- **Frontend:** Vercel Static Vite Site (`frontend/vercel.json`, `npm run build`, output `dist`, SPA rewrites, security headers).
- **Database:** MongoDB Atlas (live connection verified locally).
- **Status:** **Configuration complete — live Render & Vercel deployment pending.** No production URLs exist yet.

---

## 19. Screenshots Placeholders

Replace with genuine application screenshots before final submission:

- **Figure 1:** Login & Signup Pages — `[Insert screenshot]`
- **Figure 2:** Dashboard Overview — `[Insert screenshot]`
- **Figure 3:** My Groups & Invite Code Modal — `[Insert screenshot]`
- **Figure 4:** Add / Edit Expense (Equal, Exact Amount, Percentage) — `[Insert screenshot]`
- **Figure 5:** Expense History with Filters & Expanded Shares — `[Insert screenshot]`
- **Figure 6:** Balances & Greedy Settlement Plan — `[Insert screenshot]`
- **Figure 7:** Settlements Recording & History — `[Insert screenshot]`
- **Figure 8:** Mobile Responsive View (`390×844`) — `[Insert screenshot]`

---

## 20. Results and Discussion

The implemented system satisfies all core objectives. Integer-paise arithmetic prevented rounding loss across equal splits (`₹100 / 3 → 3334, 3333, 3333`) and percentage splits (`₹100.01` at `33.33 / 33.33 / 33.34`). Independent adversarial testing caught two subtle edge cases that were resolved before finalization: (1) stale pending settlements over-settling after an expense was edited downward, and (2) premature `₹0.01` preview allocation when percentage inputs were blank. The browser test further validated that optimized transfers (e.g., Chirag paying Phase7 Tester `₹250` directly) settle the group in minimal transfers while keeping total debtor and creditor sums strictly balanced.

---

## 21. Limitations

- Live Render and Vercel deployment has not yet been performed; URLs remain pending.
- The greedy largest-debtor/largest-creditor algorithm guarantees `≤ k − 1` transfers quickly, rather than solving the NP-hard exact minimum on rare subset-sum partitions.
- Auth endpoints do not yet enforce rate limiting.
- `Settings` page is a placeholder UI; `frontend/src/data/mockDashboardData.js` exists unused on disk.
- Free-tier Render web services spin down after inactivity (cold start delay on first request).

---

## 22. Future Scope

- Deploy live frontend on Vercel and backend on Render and attach verified screenshots/URLs.
- Add API rate limiting, HttpOnly cookie / refresh-token auth, and completed `Settings` page.
- Upgrade greedy matching to a dual max-heap (`O(k log k)`) for large groups.
- Add group edit/delete APIs, CSV/PDF expense exports, and pending-settlement email reminders.
- Set up automated CI/CD test execution on GitHub Actions.

---

## 23. Conclusion

Expense Splitter (IITR Hostel Edition) demonstrates how practical software engineering and foundational data structures combine to solve a real student problem. Through six synchronized MongoDB collections, strict integer-paise math, role-aware REST APIs, a responsive React interface, and a verified greedy settlement optimizer, the application makes shared hostel finances transparent, accurate, and easy to settle.

---

## 24. References

1. React Documentation — https://react.dev/
2. Vite Documentation — https://vite.dev/
3. Express 5 Documentation — https://expressjs.com/
4. Mongoose ODM Documentation — https://mongoosejs.com/docs/
5. MongoDB Atlas Documentation — https://www.mongodb.com/docs/atlas/
6. JSON Web Tokens (RFC 7519) — https://datatracker.ietf.org/doc/html/rfc7519
7. bcryptjs Package — https://www.npmjs.com/package/bcryptjs
8. Render Web Services Documentation — https://docs.render.com/
9. Vercel Vite Deployment Documentation — https://vercel.com/docs/frameworks/vite
