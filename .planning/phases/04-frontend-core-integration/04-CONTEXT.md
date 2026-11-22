# Phase 4 Context & Locked Decisions: Frontend Core & End-to-End Integration

## 1. Locked Decisions from Phase Discussion

### Decision 1: Hybrid View on Applications Page
- **Choice:** **Hybrid View (Table + Kanban/Card Toggle)**
- **Rules:**
  - Table view by default: dense, structured rows with company, role, type, location, applied date, deadline, status badge, and actions.
  - Quick toggle button in header to switch between Table View and Kanban Board View (cards grouped into columns by status: `SAVED`, `APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`).
  - Search bar and filters (status, jobType) work seamlessly across both views.

### Decision 2: Dual Status Transition Experience (Direct + Detailed Modal)
- **Choice:** **Direct dropdown pill + Detailed Transition Modal**
- **Rules:**
  - Fast update: A clickable status dropdown pill directly in the table row/card allows instant 1-click stage advancement.
  - Detailed update: An "Update Status" action opens a dedicated modal allowing the student to specify:
    - New status
    - Transition notes / remarks
    - Reference note (e.g. email subject, interview portal link, or recruiter note)
  - All status updates send `PATCH /api/applications/{id}/status` and append immutable history records (`oldStatus`, `newStatus`, `notes`, `changedAt`).
  - *Gmail/Email note:* In accordance with `PROJECT_SPEC.md` Section 17 (avoiding third-party OAuth roadblocks), status transitions support referencing email updates manually with prompt confirmation for uncertain updates.

### Decision 3: Deletion Modal with Reason Capture
- **Choice:** **Standard Modal with Reason Selector**
- **Rules:**
  - Clicking "Delete" opens a confirmation modal before taking destructive action.
  - Includes a reason selector dropdown with common choices:
    - "Received another job offer"
    - "Application rejected"
    - "No longer interested"
    - "Applied by mistake"
    - "Other (Custom note)"
  - Submits reason via `DELETE /api/applications/{id}` (request body `{ reason }` or query param).
  - Retains history audit trail in MongoDB and gives instant UI feedback.

---

## 2. Invariants & Architecture Constraints
- **Dual Axios Clients:**
  - `authClient` -> `http://localhost:8081` (`VITE_AUTH_API_URL`)
  - `trackerClient` -> `http://localhost:8082` (`VITE_TRACKER_API_URL`)
- **JWT Handling & Security:**
  - Token stored in `localStorage` under `auth_token`.
  - Request interceptor automatically attaches `Authorization: Bearer <token>`.
  - Response interceptor catches HTTP 401: automatically clears auth state and redirects to `/login`.
- **Client-Side Timezone Awareness (REQ-5):**
  - Uses browser timezone (`Intl.DateTimeFormat`) for rendering UTC dates and relative time (e.g. "Applied 2 days ago", local deadline format).
- **Form Validation:** React Hook Form + Zod for registration and login validation.
