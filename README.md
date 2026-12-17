# AcePeople AI — AI-Powered Employee Helpdesk & People Intelligence Platform

AcePeople AI is a full-stack employee experience, HR support, RAG policy assistant, autonomous workflow, and people intelligence platform built with **React.js, Vite, Tailwind CSS, Node.js, Express.js, MySQL 8+, and Google Gemini API (with deterministic & keyword-based fallbacks)**.

> **Demo Disclaimer**: All employee accounts, organizational metrics, and HR policies in this repository are 100% fictional demo data.

---

## 1. Folder Structure

```text
project acevector/
├── package.json                          # Root workspace orchestration scripts
├── render.yaml                           # Render Blueprint (non-Docker Web Service)
├── README.md                             # Architecture, ER diagram, API & deployment docs
├── database/
│   └── schema.sql                        # Normalized MySQL 8+ relational schema (18 tables)
├── client/                               # React + Vite + Tailwind CSS + Recharts frontend
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── index.css
│       ├── App.jsx                       # Role-protected routes for Employee & Admin portals
│       ├── context/AuthContext.jsx
│       ├── services/                     # Centralized Axios API modules
│       ├── components/                   # PortalLayout, ProtectedRoute, StatCard, StatusBadge
│       └── pages/
│           ├── LoginPage.jsx
│           ├── employee/                 # EmployeeDashboard, AcePilotPage, MyTicketsPage, WorkflowsPage, MyGrowthPage, PolicyLibraryPage
│           └── admin/                    # AdminOverviewPage, PeopleIntelligencePage, KnowledgeStudioPage, KnowledgeGapsPage, TicketConsolePage, WorkflowApprovalsPage, AuditLogsPage
└── server/                               # Node.js + Express + mysql2 + JWT + PDF + RAG backend
    ├── .env.example
    ├── package.json
    └── src/
        ├── app.js                        # Express app + production static client serving
        ├── server.js
        ├── config/                       # env.js, db.js (mysql2 pool & withTransaction)
        ├── middleware/                   # JWT auth, RBAC requireRole, validation, error handler
        ├── ai/                           # geminiClient, textProcessing, ragEngine, ticketTriageAi, growthAi, gapArticleAi
        ├── repositories/                 # Prepared-statement MySQL repositories
        ├── services/                     # Business logic, PDF 10-step ingestion, workflow transactions
        ├── controllers/                  # Express REST controllers
        ├── routes/                       # Express route definitions
        └── scripts/                      # initDb.js, seedDb.js, smokeTest.js
```

---

## 2. System Architecture

```text
+-------------------------------------------------------------------------+
|                  React 18 + Vite + Tailwind + Recharts                  |
|   Employee Portal (AcePilot, Tickets, Workflows, MyGrowth, Policies)    |
|   Admin Command Center (Analytics, PDF Studio, Gap Loop, Approvals)     |
+------------------------------------+------------------------------------+
                                     | HTTPS / Axios (Bearer JWT)
+------------------------------------v------------------------------------+
|                  Node.js + Express.js REST API Server                   |
|  Auth/RBAC Middleware -> Controllers -> Services -> Repositories        |
|                                                                         |
|  AI & RAG Layer (with Transparent Gemini / Fallback Mode Labeling)      |
|  - ragEngine.js (Preprocess -> Vector Cosine / Keyword+Synonym -> LLM)  |
|  - ticketTriageAi.js (Category, Priority, Sentiment, Dept, Summary)     |
|  - growthAi.js + Deterministic Weighted Role Competency Scorer          |
|  - gapArticleAi.js (People Intelligence Loop Article Generator)         |
|  - knowledgeService.js (pdf-parse 10-step PDF Extraction & Chunking)    |
+------------------------------------+------------------------------------+
                                     | mysql2/promise Pool + Transactions
+------------------------------------v------------------------------------+
|                     MySQL 8+ Relational Database                        |
|  18 Normalized Tables, Foreign Keys, Indexes, Prepared Statements       |
+-------------------------------------------------------------------------+
```

---

## 3. Database ER Diagram

```mermaid
erDiagram
    departments ||--o{ users : contains
    departments ||--o{ tickets : handles
    departments ||--o{ career_roles : defines
    users ||--o{ employee_leave_balances : tracks
    users ||--o{ conversations : starts
    users ||--o{ knowledge_documents : uploads
    users ||--o{ tickets : submits
    users ||--o{ workflow_requests : requests
    users ||--o{ employee_skills : holds
    users ||--o{ learning_roadmaps : follows
    users ||--o{ audit_logs : triggers

    knowledge_documents ||--o{ knowledge_chunks : splits_into
    conversations ||--o{ chat_messages : contains
    knowledge_gaps ||--o{ chat_messages : linked_to
    knowledge_documents ||--o{ knowledge_gaps : resolves
    chat_messages ||--o{ ai_feedback : receives

    tickets ||--o{ ticket_comments : has
    career_roles ||--o{ role_requirements : specifies
    career_roles ||--o{ learning_roadmaps : targets
    learning_roadmaps ||--o{ learning_milestones : breaks_into
```

---

## 4. AI / RAG Architecture & People Intelligence Loop

1. **Query Preprocessing (`server/src/ai/textProcessing.js`)**: Normalizes query, removes stopwords (including fictional demo boilerplate tokens), expands HR/IT synonyms (`pto` -> `leave`, `vacation`; `wfh` -> `remote`, `hybrid`; etc.), and classifies intent.
2. **Hybrid / Fallback Retrieval (`server/src/ai/ragEngine.js`)**:
   - Uses Gemini embeddings (`gemini-embedding-001` / `text-embedding-004`) + cosine similarity blended with keyword recall (`0.72 * vector + 0.28 * keyword`) when `GEMINI_API_KEY` is configured and chunk embeddings exist.
   - Automatically falls back to weighted keyword + synonym + heading retrieval (`keyword_fallback`) if embeddings are unavailable, transparently recording the reason in `rag_trace_json`.
3. **Confidence & Grounded Generation**:
   - If retrieval meets threshold (`RAG_MIN_SIMILARITY`, default `0.30`, with hybrid keyword alignment check), sends numbered `[S1]..[Sk]` context chunks to Gemini (`gemini-3.1-flash-lite` with automatic model fallback) or falls back to structured extractive citations (`response_mode: "fallback"`).
   - If evidence is insufficient or Gemini returns `[[INSUFFICIENT_EVIDENCE]]`, AcePilot refuses to hallucinate and automatically creates/increments a record in `knowledge_gaps`.
4. **People Intelligence Loop**:
   - **Loop 1 (Support -> Knowledge -> RAG)**: Unanswered employee question -> `knowledge_gaps` -> Admin generates & edits article -> publishes in MySQL transaction -> new chunks immediately feed subsequent AcePilot queries.
   - **Loop 2 (Skills -> Roadmaps -> Org Analytics)**: Employee enters skills & picks target role -> deterministic weighted scorer computes readiness -> milestones tracked -> Admin People Intelligence dashboard aggregates org-wide skill development.

---

## 5. REST API Documentation

### Auth & Directory
- `POST /api/auth/login` — Authenticate with email/password, returns JWT & profile.
- `POST /api/auth/register` — Self-register employee account + initialize leave balance in SQL transaction.
- `GET /api/auth/me` — Current authenticated profile + leave balance.
- `GET /api/auth/departments` — List departments.
- `GET /api/auth/employees` *(hr_admin)* — List employees.

### AcePilot Copilot
- `GET /api/copilot/conversations` — User conversation history.
- `GET /api/copilot/conversations/:id` — Messages, citations, and RAG traces.
- `POST /api/copilot/ask` — Run RAG pipeline, persist trace, and log knowledge gaps if confidence is low.
- `POST /api/copilot/messages/:messageId/feedback` — Save `helpful` / `not_helpful` feedback.

### Knowledge Ingestion & People Intelligence Loop
- `GET /api/knowledge` — List knowledge docs (published-only for employees; all for `hr_admin`).
- `GET /api/knowledge/:id` — Document details + inspected chunks.
- `POST /api/knowledge/upload-pdf` *(hr_admin)* — Multipart PDF upload (`pdf` field, max 10MB), validation, `pdf-parse`, cleaning, chunking, embedding/fallback.
- `POST /api/knowledge/articles` *(hr_admin)* — Create manual policy article.
- `PATCH /api/knowledge/:id/status` *(hr_admin)* — Toggle `draft` / `published` / `archived`.
- `GET /api/knowledge-gaps` *(hr_admin)* — List detected knowledge gaps.
- `POST /api/knowledge-gaps/:id/draft` *(hr_admin)* — Draft policy article via Gemini or fallback template.
- `POST /api/knowledge-gaps/:id/resolve` *(hr_admin)* — Publish policy article + close gap in SQL transaction.

### Smart Tickets, Workflows, MyGrowth & Analytics
- `POST /api/tickets`, `GET /api/tickets`, `GET /api/tickets/:id`, `POST /api/tickets/:id/comments`
- `PATCH /api/tickets/:id` *(hr_admin)* — Update status, priority, assignee, resolution note.
- `POST /api/workflows`, `GET /api/workflows` — Submit/list Leave, Reimbursement, or IT Provisioning workflows.
- `PATCH /api/workflows/:id/decision` *(hr_admin)* — Approve/Reject exceptions inside SQL transaction (with atomic leave deduction).
- `GET /api/growth`, `POST /api/growth/roadmap`, `PATCH /api/growth/milestones/:id`
- `GET /api/analytics/people-intelligence` *(hr_admin)* — Real-time MySQL aggregations.
- `GET /api/analytics/audit-logs` *(hr_admin)* — Audit trail.
- `GET /api/health` — MySQL + Gemini availability check.

---

## 6. Demo Credentials (Fictional)

| Role | Email | Password | Portal |
|---|---|---|---|
| HR Admin | `hr.admin@acepeople.demo` | `Admin@123` | `/admin/overview` |
| Employee | `aarav.patel@acepeople.demo` | `Employee@123` | `/employee/dashboard` |
| Employee | `meera.iyer@acepeople.demo` | `Employee@123` | `/employee/dashboard` |

---

## 7. Local Setup Instructions

1. Install backend and frontend dependencies:
   ```bash
   npm run install:all
   ```
2. Copy `server/.env.example` to `server/.env` and configure MySQL credentials (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME=acepeople_ai`) and optionally `GEMINI_API_KEY` (leave blank to run in deterministic/keyword fallback mode).
3. Initialize MySQL schema & seed fictional demo data:
   ```bash
   npm run db:init
   npm run db:seed
   ```
4. **Option A — Development Mode (separate terminals with hot reload)**:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
   Open `http://localhost:5173`.
5. **Option B — Production Single-Server Preview (mirrors Render)**:
   ```bash
   npm run build
   npm start
   ```
   Open `http://localhost:5000`.
6. Run the automated E2E verification suite:
   ```bash
   npm --prefix server run test:smoke
   ```

---

## 8. Pushing to GitHub (Pre-Deployment Checklist)

Before pushing, verify that secrets and build/dependency folders (`server/.env`, `node_modules/`, `client/dist/`) are excluded by `.gitignore`.

1. Initialize Git and verify ignored files:
   ```bash
   git init
   git status
   ```
   > Make sure `server/.env` does **not** appear in `git status`. Only `server/.env.example` should be tracked.
2. Create initial commit:
   ```bash
   git add .
   git commit -m "feat: AcePeople AI full-stack employee helpdesk and people intelligence platform"
   ```
3. Create an empty repository on GitHub (without README/license), then link and push:
   ```bash
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo-name>.git
   git push -u origin main
   ```

---

## 9. Deployment on Render (Without Docker)

### Step 1: Provision & Initialize Managed MySQL 8
1. Create a **Managed MySQL 8+** database (e.g., Aiven for MySQL, Railway MySQL, or AWS RDS) and note `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`.
2. Run the schema and seed scripts once against your managed database (or import `database/schema.sql` directly via MySQL client):
   ```bash
   # Point server/.env temporarily or pass env vars in shell, then run:
   npm --prefix server run db:init
   npm --prefix server run db:seed
   ```

### Step 2: Deploy on Render
You can deploy in one click using the preconfigured **`render.yaml`** Blueprint or create a manual **Web Service** on Render:

- **Environment / Runtime**: `Node`
- **Build Command**:
  ```bash
  npm --prefix server install && npm --prefix client install && npm --prefix client run build
  ```
- **Start Command**:
  ```bash
  npm --prefix server start
  ```
- **Health Check Path**: `/api/health`

### Step 3: Configure Render Environment Variables

| Variable | Value / Example | Notes |
|---|---|---|
| `NODE_ENV` | `production` | Enables production static serving of `client/dist` |
| `PORT` | `10000` | Render default web port |
| `DB_HOST` | `<managed-mysql-host>` | From your Managed MySQL provider |
| `DB_PORT` | `3306` | Or provider port (e.g., `15324` on Aiven) |
| `DB_USER` | `<managed-mysql-user>` | Database username |
| `DB_PASSWORD` | `<managed-mysql-password>` | Database password |
| `DB_NAME` | `acepeople_ai` | Or provider's default DB name |
| `DB_SSL` | `true` | Required by most Managed MySQL hosts |
| `JWT_SECRET` | `<long-random-secret>` | Auto-generated if using `render.yaml` |
| `GEMINI_API_KEY` | `<your-gemini-api-key>` | Optional; system runs in fallback mode if omitted |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | Active Gemini generation model |
| `GEMINI_EMBEDDING_MODEL` | `gemini-embedding-001` | Active Gemini embedding model |

### Step 4: Post-Deploy Verification
1. Visit `https://<your-render-service>.onrender.com/api/health` and confirm:
   - `"status": "healthy"`
   - `"database": { "status": "connected" }`
2. Open `https://<your-render-service>.onrender.com/` and sign in with the seeded Employee or HR Admin credentials.
