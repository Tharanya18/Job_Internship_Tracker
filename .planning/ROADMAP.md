# Development Roadmap & Implementation Plan: Smart Career Application Tracker

## Phase Overview

| Phase | Title | Focus Area | Deliverables | Status |
|---|---|---|---|---|
| **Phase 1** | Project Setup & Architecture Foundations | Multi-project setup & Environment Config | `auth-service`, `career-tracker-service`, `frontend`, `.env.example`, DB configurations | Completed |
| **Phase 2** | AuthService Development | MySQL & Secure JWT Authentication | User entity, BCrypt hashing, JWT issuance & expiration, Register/Login/Me APIs | Completed |
| **Phase 3** | CareerTrackerService Core | MongoDB, Data Isolation & History | JWT filter, User data isolation, Compound indexes, Status transitions, Immutable history | Completed |
| **Phase 4** | Frontend Core & End-to-End Integration | React UI & Dual-API Integration | Auth forms, Protected routes, Application tables, Quick Add modal, Timezone support | Completed |
| **Phase 5** | Dashboard & Analytics Module | Real-time Metrics & Aggregations | User-isolated aggregation pipelines, Recharts widgets, Conversion funnels | Planned |
| **Phase 6** | Reminders & Automated Notifications | Timezone Reminders & Duplicate Prevention | UTC reminders, Atomic scheduler checks, In-app notifications, Notification drawer | Planned |
| **Phase 7** | AI Integration (P1 Differentiator) | Secure Gemini API & Robust Fallback | Server-side Gemini calls, Structured JSON validation, Graceful fallback handling | Planned |
| **Phase 8** | Integration Testing, Deployment & Demo | E2E Testing, Deployment Guides & Seed Data | Integration test suite, Deployment instructions, Seed script, Demo presentation | Planned |

---

## Detailed Implementation Phases & Executable Tasks

### Phase 1: Project Setup & Architecture Foundations
- **Dependencies:** None
- **Tasks:**
  1. Initialize workspace structure: `/auth-service`, `/career-tracker-service`, `/frontend`.
  2. Setup `auth-service` (Spring Boot 3, Java 17, Spring Web, Spring Data JPA, MySQL Driver, Lombok, jjwt-api, jjwt-impl, jjwt-jackson).
  3. Setup `career-tracker-service` (Spring Boot 3, Java 17, Spring Web, Spring Data MongoDB, Lombok, jjwt).
  4. Setup `frontend` (React + TypeScript via Vite, Tailwind CSS, Lucide React, Axios, React Router v6, Recharts).
  5. **[REQ-11] Environment Variable Documentation:**
     - Create `.env.example` in root and component-specific environment templates:
       - `auth-service/src/main/resources/application.yml`: `PORT` (8081), `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRATION_MS`.
       - `career-tracker-service/src/main/resources/application.yml`: `PORT` (8082), `SPRING_DATA_MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`.
       - `frontend/.env.example`: `VITE_AUTH_API_URL` (http://localhost:8081), `VITE_TRACKER_API_URL` (http://localhost:8082).
  6. Verify compilation and startup for all three applications.
- **Verification Criteria:**
  - `auth-service` boots cleanly on port 8081.
  - `career-tracker-service` boots cleanly on port 8082.
  - `frontend` boots cleanly on Vite default port (5173).
  - All environment variables are documented with clear descriptions and secure defaults.

---

### Phase 2: AuthService Development (MySQL + Secure JWT)
- **Dependencies:** Phase 1 complete.
- **Tasks:**
  1. Implement `User` JPA Entity (`id`, `name`, `email`, `password`, `created_at`) with unique email index.
  2. Implement `UserRepository` with query methods `findByEmail` and `existsByEmail`.
  3. **[REQ-1] Secure JWT Issuance & Expiration:**
     - Implement `JwtService` using HMAC-SHA256 with a cryptographically secure 256-bit+ secret.
     - Include claims: `userId`, `email`, `iat` (issued at), and configurable `exp` (expiration timestamp, default 24 hours).
     - Implement strict token validation: verify signature, validate expiration against system clock, handle `ExpiredJwtException`, `MalformedJwtException`, and `SignatureException`.
  4. Configure Spring Security (`SecurityConfig`):
     - Password hashing via `BCryptPasswordEncoder` (strength 10+).
     - Permit-all on `/api/auth/register` and `/api/auth/login`.
     - Bearer token authentication required for `/api/auth/me`.
  5. Implement `AuthService` and `AuthController`:
     - `POST /api/auth/register` (validates name, email, password strength; checks uniqueness; hashes password; returns user/token).
     - `POST /api/auth/login` (verifies credentials; issues signed JWT; returns token and user info).
     - `GET /api/auth/me` (extracts user identity from JWT and returns user details).
  6. Global exception handler returning standardized error envelopes (400 validation, 401 unauthorized, 409 conflict).
- **Verification Criteria:**
  - Valid registration returns HTTP 201 with token and user details.
  - Duplicate registration returns HTTP 409 Conflict.
  - Login returns valid signed JWT token containing valid expiration claim.
  - Expired tokens or tampered signatures are rejected with HTTP 401 Unauthorized.
  - `GET /api/auth/me` returns the authenticated user's profile.

---

### Phase 3: CareerTrackerService Core (MongoDB, Data Isolation & History)
- **Dependencies:** Phase 1, shared JWT signing secret contract with Phase 2.
- **Tasks:**
  1. **[REQ-1] JWT Validation Filter:** Configure `JwtAuthenticationFilter` in Spring Security to validate incoming tokens against the shared secret, reject expired/invalid tokens with HTTP 401, extract `userId` claim, and populate `SecurityContextHolder`.
  2. **[REQ-2] Strict User-Level Data Isolation:**
     - Enforce security pattern: `userId` is obtained strictly from `SecurityContext`.
     - Reject/ignore any `userId` sent in request bodies, path variables, or query parameters.
     - All repository finder methods must include `userId` as a mandatory parameter (e.g. `findByIdAndUserId(id, userId)`).
     - Ensure User A attempting to read/update/delete User B's resources receives HTTP 404 Not Found or HTTP 403 Forbidden.
  3. **[REQ-4] MongoDB Indexing:**
     - Configure compound and single-field indexes via `@CompoundIndex` / `@Indexed` or MongoTemplate initialization:
       - `applications`: `{ "userId": 1 }`, `{ "userId": 1, "status": 1 }`, `{ "userId": 1, "deadline": 1 }`.
       - `application_history`: `{ "userId": 1, "applicationId": 1, "changedAt": 1 }`.
       - `reminders`: `{ "userId": 1, "reminderDate": 1 }`, `{ "completed": 1, "notified": 1, "reminderDate": 1 }`.
       - `notifications`: `{ "userId": 1, "isRead": 1, "createdAt": -1 }`.
  4. Create Mongo Documents & Repositories:
     - `Application` document: `id`, `userId`, `companyName`, `jobRole`, `jobType`, `jobUrl`, `location`, `appliedDate`, `deadline`, `status`, `notes`, `createdAt`, `updatedAt`.
     - `ApplicationHistory` document: `id`, `userId`, `applicationId`, `oldStatus`, `newStatus`, `notes`, `changedAt`.
  5. **[REQ-3] Immutable Application Status History:**
     - Implement `ApplicationService.updateStatus(id, newStatus, notes)`:
       - Verify application ownership (`findByIdAndUserId`).
       - Update application's current `status` and `updatedAt`.
       - Insert a new `ApplicationHistory` record with `oldStatus`, `newStatus`, `changedAt = Instant.now()`, `notes`.
       - Maintain history collection as strictly append-only (no update or delete APIs for history records).
  6. Implement CRUD endpoints in `ApplicationController`:
     - `POST /api/applications`
     - `GET /api/applications` (supports `status`, `jobType`, `search` filtering, strictly scoped to user)
     - `GET /api/applications/{id}`
     - `PUT /api/applications/{id}`
     - `PATCH /api/applications/{id}/status`
     - `DELETE /api/applications/{id}` (cascades deletion of associated reminders)
     - `GET /api/applications/{id}/history` (chronological status history)
- **Verification Criteria:**
  - Unauthenticated requests return HTTP 401.
  - Queries return strictly the documents belonging to the authenticated `userId`.
  - Attempts to access another user's application by ID fail with HTTP 404/403.
  - Status updates create an immutable entry in `application_history` with exact timestamp.
  - MongoDB indexes are verified via `getIndexes()` in MongoDB.

---

### Phase 4: Frontend Core & End-to-End Integration
- **Dependencies:** Phase 2 and Phase 3 running.
- **Tasks:**
  1. Setup Axios clients: `authClient` (baseURL `http://localhost:8081`) and `trackerClient` (baseURL `http://localhost:8082`).
  2. Implement request/response interceptors:
     - Automatically attach `Authorization: Bearer <token>` from `localStorage`.
     - Response interceptor catching HTTP 401 (token expired/invalid) to clear credentials and redirect to `/login`.
  3. Setup `AuthContext` managing authentication state, token storage, and user profile.
  4. Implement Navigation & Layout:
     - Responsive sidebar/header with links to Dashboard, Applications, Reminders, Notifications, Analytics.
     - Protected route wrapper (`ProtectedRoute.tsx`).
  5. Build Pages:
     - `Login.tsx` & `Register.tsx` with Zod validation.
     - `Applications.tsx`: Interactive table with status badges, search bar, status and job-type dropdown filters.
     - `QuickAddModal.tsx`: Lightweight modal requiring only Company, Role, and Status for rapid entry.
     - `ApplicationDetails.tsx`: Full details view, edit modal, status transition modal, and visual history timeline.
  6. **[REQ-5] Client-side Timezone Awareness:**
     - Capture browser timezone using `Intl.DateTimeFormat().resolvedOptions().timeZone`.
     - Render all UTC timestamps formatted to user's local timezone.
- **Verification Criteria:**
  - User can register, log in, create applications via Quick Add, and see them listed.
  - Status transitions trigger immediate timeline updates.
  - 401 responses automatically log out the user and redirect to login.
  - Timestamps display accurately in the user's local timezone.

---

### Phase 5: Dashboard & Analytics Module (COMPLETED & VERIFIED)
- **Status:** Completed
- **Verification Report:** [.planning/phases/05-dashboard-analytics-module/VERIFICATION.md](file:///c:/Users/senth/Project/.planning/phases/05-dashboard-analytics-module/VERIFICATION.md)
- **Dependencies:** Phase 3 and Phase 4.
- **Tasks:**
  1. Implement Analytics Aggregation endpoints in `CareerTrackerService`:
     - **[REQ-2] Strict User Isolation in Aggregations:** All aggregation pipelines start with `$match: { userId: currentUserId }`.
     - `GET /api/analytics/overview`: Total, In-Progress (`APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`), Interviews, Offers.
     - `GET /api/analytics/status`: Status distribution count for donut/pie chart.
     - `GET /api/analytics/monthly`: Monthly application count for bar chart.
     - `GET /api/analytics/conversion`: Conversion rates (Applied -> Assessment -> Interview -> Offer).
  2. Implement `Dashboard.tsx`:
     - Metric KPI cards (Total, In Progress, Interviews, Offers).
     - Recent applications summary table.
     - Approaching deadlines widget.
     - Quick Add button trigger.
  3. Implement `Analytics.tsx`:
     - Recharts Pie/Donut chart for Status Distribution.
     - Recharts Bar/Area chart for Monthly Application Volume.
     - Conversion funnel cards with percentages.
- **Verification Criteria:**
  - Dashboard counts accurately reflect only the authenticated user's applications.
  - Charts update when application statuses change.
  - Aggregation pipelines execute efficiently leveraging MongoDB indexes.

---

### Phase 6: Reminders & Automated Notifications (COMPLETED & VERIFIED)
- **Status:** Completed
- **Verification Report:** [.planning/phases/06-reminders-automated-notifications/VERIFICATION.md](file:///c:/Users/senth/Project/.planning/phases/06-reminders-automated-notifications/VERIFICATION.md)
- **Dependencies:** Phase 3 and Phase 4.
- **Tasks:**
  1. **[REQ-5] Timezone-Aware Reminders:**
     - `Reminder` document: `id`, `userId`, `applicationId`, `title`, `reminderType`, `reminderDate` (stored as UTC `Instant`), `completed`, `notified`.
     - API endpoints in `ReminderController`:
       - `POST /api/reminders`: Accepts ISO-8601 UTC string.
       - `GET /api/reminders`: Returns user's reminders.
       - `GET /api/reminders/upcoming`: Returns uncompleted reminders ordered by `reminderDate` ascending.
       - `PATCH /api/reminders/{id}/complete`: Toggles completion status.
       - `DELETE /api/reminders/{id}`: Deletes reminder.
  2. **[REQ-6] Duplicate Notification Prevention:**
     - Configure Spring Scheduler `@Scheduled(cron = "0 * * * * ?")` in `CareerTrackerService`.
     - Query condition: `completed == false`, `notified == false`, `reminderDate <= Instant.now()`.
     - Implement atomic transition using `mongoTemplate.findAndModify` with query `{ _id: reminderId, notified: false }` and update `{ $set: { notified: true } }`.
     - If the atomic update succeeds, insert the `Notification` document (`id`, `userId`, `reminderId`, `title`, `message`, `isRead = false`, `createdAt = Instant.now()`). This guarantees that concurrent runs or retries will never produce duplicate notifications.
  3. Notification endpoints in `NotificationController`:
     - `GET /api/notifications`: Retrieves notifications (ordered by `createdAt` descending).
     - `PATCH /api/notifications/{id}/read`: Marks single notification as read.
     - `PATCH /api/notifications/read-all`: Marks all user notifications as read.
  4. Frontend UI:
     - Notification bell in header displaying unread badge count.
     - `Notifications.tsx` drawer/page displaying alerts with quick actions.
     - `Reminders.tsx` page to view and create upcoming reminders.
- **Verification Criteria:**
  - Reminders scheduled across past/future are converted into notifications exactly once when due.
  - No duplicate notification documents are ever created for a single reminder.
  - Timestamps render correctly regardless of client local timezone.

---

### Phase 7: AI Integration (P1 Differentiator) (COMPLETED & VERIFIED)
- **Status:** Completed
- **Verification Report:** [.planning/phases/07-ai-integration-gemini/VERIFICATION.md](file:///c:/Users/senth/Project/.planning/phases/07-ai-integration-gemini/VERIFICATION.md)
- **UAT Report:** [.planning/phases/07-ai-integration-gemini/07-UAT.md](file:///c:/Users/senth/Project/.planning/phases/07-ai-integration-gemini/07-UAT.md)
- **Dependencies:** Phase 4 completed.
- **Tasks:**
  1. **[REQ-7] Secure Gemini API Integration:**
     - Implement `GeminiService` calling Google Gemini REST API using `RestClient` or `WebClient`.
     - API key is retrieved strictly via `@Value("${gemini.api.key}")` / environment variable `GEMINI_API_KEY`.
     - Ensure the API key is never exposed to the frontend and never logged in server logs.
  2. **[REQ-8] Structured JSON Response Validation:**
     - System prompt instructs Gemini to output strict JSON conforming to schema:
       ```json
       {
         "companyName": "string or null",
         "jobRole": "string or null",
         "jobType": "INTERNSHIP | FULL_TIME | PART_TIME | null",
         "location": "string or null",
         "skills": ["string"],
         "deadline": "YYYY-MM-DD or null"
       }
       ```
     - Validate Gemini response using Jackson `ObjectMapper` and Bean Validation against `JobParseResponseDto`.
     - Sanitize extracted fields (null fallback rather than hallucinated or invalid values).
  3. **[REQ-9] AI Parsing Failure Fallback:**
     - Implement comprehensive error handling (`try-catch` covering timeouts, rate limits 429, missing key, invalid JSON).
     - If Gemini is unavailable or parsing fails, return a graceful response envelope: `{ "success": false, "error": "AI parsing unavailable. Please fill manually.", "data": null }`.
     - Frontend UI displays a non-blocking toast warning and keeps all form inputs editable for manual entry.
  4. Implement `POST /api/ai/parse-job` endpoint and connect it to "AI Quick Fill" tab in frontend Add Application modal.
  5. (Optional) Implement `POST /api/ai/generate-followup` for recruiter follow-up message generation.
- **Verification Criteria:**
  - Valid job descriptions populate form fields with extracted company, role, type, and deadline.
  - Invalid inputs, API failures, or missing API key gracefully trigger fallback without crashing the UI or blocking manual entry.
  - Gemini API key is never visible in network requests made by the frontend.

---

### Phase 8: Integration Testing, Deployment & Demo Readiness (COMPLETED & VERIFIED)
- **Status:** Completed
- **Verification Report:** [.planning/phases/08-integration-deployment-demo/VERIFICATION.md](file:///c:/Users/senth/Project/.planning/phases/08-integration-deployment-demo/VERIFICATION.md)
- **UAT Report:** [.planning/phases/08-integration-deployment-demo/08-UAT.md](file:///c:/Users/senth/Project/.planning/phases/08-integration-deployment-demo/08-UAT.md)
- **Context:** [.planning/phases/08-integration-deployment-demo/08-CONTEXT.md](file:///c:/Users/senth/Project/.planning/phases/08-integration-deployment-demo/08-CONTEXT.md)
- **Plans:**
  - Plan 1: [.planning/phases/08-integration-deployment-demo/08-01-PLAN.md](file:///c:/Users/senth/Project/.planning/phases/08-integration-deployment-demo/08-01-PLAN.md)
  - Plan 2: [.planning/phases/08-integration-deployment-demo/08-02-PLAN.md](file:///c:/Users/senth/Project/.planning/phases/08-integration-deployment-demo/08-02-PLAN.md)
- **Dependencies:** Phases 1 through 7.
- **Tasks:**
  1. **[REQ-10] Complete Integration Testing:**
     - **Auth & JWT Flow Tests:** Test registration, login, expired token rejection, tampered signature rejection.
     - **Data Isolation Tests:** Verify User A cannot access User B's applications, history, reminders, or notifications (expect 404/403).
     - **Immutability Tests:** Verify `application_history` records cannot be modified or deleted directly.
     - **Scheduler & Idempotency Tests:** Test reminder scheduler to verify zero duplicate notifications under simulated concurrency.
     - **AI Fallback Tests:** Test endpoint behavior with mock invalid API responses to ensure graceful degradation.
  2. **[REQ-12] Complete Deployment Instructions:**
     - Write step-by-step production deployment guide (`DEPLOYMENT.md`):
       - **Frontend:** Vercel deployment with environment variables `VITE_AUTH_API_URL` and `VITE_TRACKER_API_URL`.
       - **AuthService:** Render / Railway Dockerfile deployment with MySQL service or Railway MySQL plugin.
       - **CareerTrackerService:** Render / Railway Dockerfile deployment with MongoDB Atlas connection URI.
       - **Database:** MongoDB Atlas cluster setup, IP whitelisting, and index creation verification.
       - **CORS Configuration:** Configure allowed origins for production frontend domain on both Spring Boot services.
  3. Demo Dataset & Seeder:
     - Implement demo data seeder (sample student account with realistic data: Google, Microsoft, Amazon, Zoho, Infosys, TCS, Freshworks).
  4. Demo Script Preparation:
     - Finalize 4-5 minute live hackathon demonstration walkthrough (Problem -> Dashboard -> Quick Add -> Status transition & history -> Reminders & notification -> Analytics).
- **Verification Criteria:**
  - All automated integration tests pass cleanly.
  - Both services and frontend deploy and communicate successfully in a staging/production environment.
  - End-to-end demonstration runs flawlessly without manual database fixes or runtime errors.
