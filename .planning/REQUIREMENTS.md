# Requirements Specification: Smart Career Application Tracker

## 1. Scope Priority Matrix
- **P0 (Must-Have MVP):** Authentication, Application CRUD, Status Lifecycle Tracking, Application History Logging, Search & Filters, Dashboard Metrics, Reminders & Spring Scheduler In-App Notifications, Progress Analytics.
- **P1 (Nice-to-Have Enhancements):** AI Job Description Parser (Gemini API), AI Follow-up Email Generator, CSV Export.
- **Explicitly Excluded (Out of Scope):** Full job portal, job scraping, automated bot applications, recruiter/admin accounts, external calendar/Gmail sync, resume builder, microservice infrastructure (Kafka, Redis, Gateway).

---

## 2. Functional Requirements (P0 - MVP)

### FR-AUTH: Authentication & Account Management (AuthService)
- **FR-AUTH-1:** User registration (`POST /api/auth/register`) with name, unique email, and password. Passwords stored with BCrypt hashing (strength >= 10).
- **FR-AUTH-2 (Secure JWT Issuance & Expiration):** User login (`POST /api/auth/login`) returning a signed JWT token using HMAC-SHA256 (minimum 256-bit secret) containing claims: `userId`, `email`, `iat` (issued at), and `exp` (expiration, default 24h).
- **FR-AUTH-3:** Current user identity retrieval (`GET /api/auth/me`) validating bearer token and returning user profile.
- **FR-AUTH-4:** Email uniqueness validation returning standardized HTTP 409 Conflict.
- **FR-AUTH-5:** Graceful handling of expired or tampered JWTs returning standardized HTTP 401 Unauthorized responses with clear error headers.

### FR-APP: Application Management (CareerTrackerService)
- **FR-APP-1:** Application creation (`POST /api/applications`) capturing `companyName` (required), `jobRole` (required), `status` (required, default `APPLIED`), `jobType`, `jobUrl`, `location`, `appliedDate`, `deadline`, and `notes`.
- **FR-APP-2 (Strict User-Level Data Isolation):** Application listing with multi-field search and filtering (`GET /api/applications?status=&jobType=&search=&page=&size=`). Every database query enforces the authenticated `userId` extracted strictly from the JWT. The service must reject or ignore any client-supplied `userId`.
- **FR-APP-3:** Single application details retrieval (`GET /api/applications/{id}`) ensuring strict ownership verification (returns 404 or 403 if document belongs to another user).
- **FR-APP-4:** Application modification (`PUT /api/applications/{id}`) updating editable fields with ownership enforcement.
- **FR-APP-5:** Application deletion (`DELETE /api/applications/{id}`) with cascading/associated history and reminder cleanup, strictly scoped to the owner.

### FR-HIST: Status Lifecycle & History Tracking
- **FR-HIST-1:** Support application statuses: `SAVED`, `APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`.
- **FR-HIST-2:** Status transition API (`PATCH /api/applications/{id}/status`) allowing state change with optional transition notes.
- **FR-HIST-3 (Immutable Application Status History):** Automatic creation of an immutable `application_history` record on status change recording `userId`, `applicationId`, `oldStatus`, `newStatus`, `notes`, and `changedAt` (UTC Instant). History records are append-only; no update or delete endpoints exist for history records.
- **FR-HIST-4:** Timeline history query (`GET /api/applications/{id}/history`) sorted chronologically ascending.

### FR-REM: Smart Reminders & In-App Notifications
- **FR-REM-1 (Timezone-Aware Reminders):** Reminder creation (`POST /api/reminders`) specifying `applicationId`, `title`, `reminderType` (`DEADLINE`, `INTERVIEW`, `ASSESSMENT`, `FOLLOW_UP`), and `reminderDate` stored as UTC `Instant`. The client transmits ISO-8601 UTC strings alongside client timezone metadata for accurate local rendering.
- **FR-REM-2:** Reminder listing (`GET /api/reminders` and `GET /api/reminders/upcoming`).
- **FR-REM-3:** Reminder completion toggle (`PATCH /api/reminders/{id}/complete`).
- **FR-REM-4 (Duplicate Notification Prevention):** Background Spring Scheduler process checking overdue/due unnotified reminders periodically (every 60 seconds). Utilizes atomic status transitions (e.g. `findOneAndUpdate` or atomic conditional update `notified: false -> true`) before creating the notification document to eliminate race conditions and duplicate alerts.
- **FR-REM-5:** Notification listing (`GET /api/notifications`) and read management (`PATCH /api/notifications/{id}/read`, `PATCH /api/notifications/read-all`).

### FR-DASH: Dashboard & Analytics
- **FR-DASH-1:** Overview statistics (`GET /api/analytics/overview`): Total applications, in-progress count, interview count, offer count, isolated strictly by user.
- **FR-DASH-2:** Status distribution breakdown (`GET /api/analytics/status`) for donut/pie chart visualization.
- **FR-DASH-3:** Monthly application volume timeline (`GET /api/analytics/monthly`) for bar/line charts.
- **FR-DASH-4:** Conversion rates calculation (`GET /api/analytics/conversion`): Applied -> Assessment -> Interview -> Offer percentages.

---

## 3. Functional Requirements (P1 - Enhancements)

### FR-AI: AI-Assisted Entry & Utilities
- **FR-AI-1 (Secure Gemini API Integration):** Server-side integration calling Gemini API directly from `CareerTrackerService`. The API key is stored strictly in server environment variables, never logged, and never exposed to the frontend.
- **FR-AI-2 (Structured JSON Response Validation):** Accepts raw job description text payload (`POST /api/ai/parse-job`), queries Gemini using structured schema prompting, and strictly parses/validates the returned JSON against a strict DTO schema (`companyName`, `jobRole`, `jobType`, `location`, `skills`, `deadline`).
- **FR-AI-3 (AI Parsing Failure Fallback):** If the Gemini API key is missing, network fails, rate limits occur, or Gemini returns malformed output, the backend returns a clean fallback error structure with HTTP 200/422 status, enabling the frontend to seamlessly fallback to manual form entry with an informative, non-blocking toast warning.
- **FR-AI-4:** Follow-up email drafter (`POST /api/ai/generate-followup`): Generates a tailored recruiter follow-up message based on company, role, and current status.

---

## 4. Non-Functional Requirements & Engineering Standards

### NFR-SEC: Security & Isolation
- **NFR-SEC-1 (Zero Trust User ID):** `CareerTrackerService` never accepts or relies on `userId` in the HTTP request body, path, or query parameters. The authenticated user ID is extracted solely from the validated JWT claims.
- **NFR-SEC-2 (Cross-User Isolation):** Any attempt to access, mutate, or delete another user's document returns HTTP 404 Not Found or HTTP 403 Forbidden.
- **NFR-SEC-3 (JWT Expiration & Verification):** Tokens expire after a strict TTL (e.g., 24 hours). Expired, malformed, or tampered signatures immediately fail with HTTP 401.

### NFR-PERF: Database Indexing & Performance
- **NFR-PERF-1 (MongoDB Indexing):** Collections must define explicit compound and single-field indexes:
  - `applications`: `{ userId: 1 }`, `{ userId: 1, status: 1 }`, `{ userId: 1, deadline: 1 }`
  - `application_history`: `{ userId: 1, applicationId: 1, changedAt: 1 }`
  - `reminders`: `{ userId: 1, reminderDate: 1 }`, `{ completed: 1, notified: 1, reminderDate: 1 }`
  - `notifications`: `{ userId: 1, isRead: 1, createdAt: -1 }`
- **NFR-PERF-2 (Query Speed):** Indexed read queries must resolve in under 50ms under standard hackathon workloads.

### NFR-DOC: Operations, Environment & Deployment
- **NFR-DOC-1 (Environment Variable Documentation):** Comprehensive `.env.example` and `application.yml` documentation for all three components:
  - `auth-service`: `PORT`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRATION_MS`
  - `career-tracker-service`: `PORT`, `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`
  - `frontend`: `VITE_AUTH_API_URL`, `VITE_TRACKER_API_URL`
- **NFR-DOC-2 (Deployment Instructions):** Detailed, step-by-step deployment guide for frontend (Vercel), backend services (Render / Railway), and managed databases (MySQL & MongoDB Atlas).
