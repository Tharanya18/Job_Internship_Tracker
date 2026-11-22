# Phase 3 Context & Locked Decisions: CareerTrackerService Core

## 1. Locked Decisions from Phase Discussion

### Decision 1: Initial Timeline Entry on Creation
- **Choice:** **Automatic initial history recording**
- **Rules:**
  - When an application is created via `POST /api/applications`, the system immediately logs an initial `ApplicationHistory` document.
  - Initial history values: `oldStatus = null`, `newStatus = application.getStatus()` (e.g. `APPLIED`), `notes = "Application created"`, `changedAt = Instant.now()`.
  - Guarantees the application timeline always starts with a creation milestone.

### Decision 2: Application Deletion & Audit History Retention
- **Choice:** **Retain audit history permanently with deletion reason**
- **Rules:**
  - `DELETE /api/applications/{id}` accepts a deletion reason (e.g., `reason` in query param or JSON request body, with common options: "Received another job offer", "Application rejected", "No longer interested", "Applied by mistake", or custom text).
  - Before the application document is removed from `applications`, the service records a final immutable `ApplicationHistory` entry:
    - `oldStatus`: Current application status (e.g., `INTERVIEW`)
    - `newStatus`: `null` (or `"DELETED"`)
    - `notes`: `"Application deleted. Reason: " + deletionReason`
    - `companyName`: Snapshot of `application.getCompanyName()` for self-contained auditability
    - `jobRole`: Snapshot of `application.getJobRole()`
    - `changedAt`: `Instant.now()`
  - The application is then deleted from the `applications` collection. Associated history records remain permanently retained in `application_history`.

### Decision 3: Flexible Listing & Pagination Policy
- **Choice:** **Flexible pagination**
- **Rules:**
  - `GET /api/applications`:
    - If `page` and `size` parameters are provided: returns paginated results (`Page<ApplicationResponse>`).
    - If `page` and `size` parameters are omitted: returns all applications for the authenticated user (`List<ApplicationResponse>`).
  - Default sort order: `updatedAt` descending (most recently active applications first).
  - Multi-field filtering supported: `status`, `jobType`, and text `search` (matching company name or job role case-insensitively).

---

## 2. Invariants & Security Architecture
- **Stateless JWT Validation (REQ-1):** Validates Bearer token using shared `jwt.secret`. Extracts `userId` claim and sets `SecurityContextHolder`.
- **Strict User-Level Data Isolation (REQ-2):** Zero-trust policy. `userId` is never accepted from the request payload. Every query in `ApplicationRepository` and `ApplicationHistoryRepository` must enforce `{ userId }`. User A cannot access or mutate User B's documents (returns 404 Not Found or 403 Forbidden).
- **Immutable Status History (REQ-3):** `application_history` is strictly append-only. There are no update or delete endpoints for history records.
- **MongoDB Indexing (REQ-4):**
  - `applications`: `{ userId: 1 }`, `{ userId: 1, status: 1 }`, `{ userId: 1, deadline: 1 }`
  - `application_history`: `{ userId: 1, applicationId: 1, changedAt: 1 }`
- **Application Lifecycle Statuses:**
  - `SAVED`, `APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`
