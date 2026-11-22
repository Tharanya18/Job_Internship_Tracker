# Phase 8 Context & Locked Decisions: Integration Testing, Deployment & Demo Readiness

## 1. Locked Decisions from Phase Discussion

### Decision 1: Dual Demo Data Seeder Strategy
- **Choice:** **Frontend 1-Click Button + Standalone CLI Seeder Script**
- **Details:**
  - **In-App 1-Click Seeder:** In `Dashboard.tsx` (when empty) and `Navbar` / user profile menu, provide a prominent "Load Demo Portfolio" button that injects a curated portfolio of 8-10 realistic student applications (Google, Amazon, Microsoft, Stripe, Zoho, Infosys, TCS, Freshworks) across diverse stages (`SAVED`, `APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`), populated status history timelines, approaching deadlines, and pre-scheduled reminders.
  - **Standalone Script:** `scripts/seed-demo.js` (executable via `node scripts/seed-demo.js`) that creates a demo student account (`demo@smarttracker.com` / `Demo@12345`) and populates it via REST endpoints.

### Decision 2: Containerization & Deployment Artifacts ([REQ-12])
- **Choice:** **Multi-Stage Dockerfiles + Root `docker-compose.yml` + Production Guide (`DEPLOYMENT.md`)**
- **Details:**
  - `auth-service/Dockerfile`: Multi-stage build with Eclipse Temurin JDK 17 / JRE 17 Alpine runtime, exposing port 8081.
  - `career-tracker-service/Dockerfile`: Multi-stage build with Eclipse Temurin JDK 17 / JRE 17 Alpine runtime, exposing port 8082.
  - `frontend/Dockerfile`: Multi-stage build (Node 20 build -> Nginx Alpine serving static `dist/` with reverse proxy config), exposing port 80/5173.
  - Root `docker-compose.yml`: Spins up MySQL 8, MongoDB 7, `auth-service`, `career-tracker-service`, and `frontend` with container healthchecks, internal network, and volume persistence.
  - `DEPLOYMENT.md`: Step-by-step production deployment guide for Vercel (Frontend), Render / Railway (Spring Boot services), MongoDB Atlas, and MySQL with CORS and environment variable configuration.

### Decision 3: Automated Integration & Security Test Suite ([REQ-10])
- **Choice:** **MockMvc Regression Tests + Standalone E2E Test Runner (`scripts/test-e2e.js`)**
- **Details:**
  - Verify Auth & JWT flows: Registration, login, expired token rejection, tampered signature rejection.
  - Verify Data Isolation: User A cannot read, update, or delete User B's applications, reminders, or notifications (returns 404/403).
  - Verify Immutability: Confirm `application_history` is strictly append-only (no update/delete endpoints).
  - Verify Scheduler Idempotency: Confirm atomic `findAndModify` guarantees zero duplicate notification documents.
  - Verify AI Fallback: Confirm `POST /api/ai/parse-job` degrades to heuristic parser when API key is missing/invalid.

### Decision 4: Live Hackathon Demo Presentation Script
- **Choice:** **`DEMO_SCRIPT.md` (4-Minute Judge Walkthrough)**
- **Details:**
  - Minute 0–1: Problem statement (spreadsheet chaos) & instantaneous login to Dashboard with KPI cards.
  - Minute 1–2: AI Smart Fill in Quick Add (pasting raw JD -> auto-population) & Kanban 1-click status transitions.
  - Minute 2–3: Immutable status timeline history, deletion reason modal, and timezone-aware reminder popover.
  - Minute 3–4: AI Recruiter Outreach drafter, visual analytics donut & 4-stage funnel conversion rate.

---

## 2. Invariants & Scope Boundaries
- **Zero-Trust Security Contract ([REQ-2]):** Never allow client-supplied `userId`.
- **Duplicate Prevention Contract ([REQ-6]):** Never permit duplicate notification documents.
- **Offline Fallback Contract ([REQ-9]):** Zero HTTP 500 errors if external AI is unconfigured.
- **Out of Scope:** External OAuth (Google/GitHub login), external calendar integration (Google Calendar), resume builder, Kafka/Redis microservice infrastructure.
