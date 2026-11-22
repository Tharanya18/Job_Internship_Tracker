# Smart Career Application Tracker
## Complete Hackathon Software Project Specification

### Project Objective
Build a centralized, intelligent platform that helps students organize job and internship applications, track their progress, manage deadlines, and understand their job-search performance without manually maintaining spreadsheets.

---

### Finalized Technical Architecture
- **AuthService**: Spring Boot (Java 17) + MySQL (Port 8081) — Authentication and user management.
- **CareerTrackerService**: Spring Boot (Java 17) + MongoDB (Port 8082) — All remaining business functionality in one packaged modular monolith service.
- **Frontend**: React + TypeScript + Tailwind CSS (Vite) — Communicates with both services using REST APIs and JWT.
- **AI Integration**: Gemini API (structured JSON output) — Optional/P1 enhancement for Job Description parsing.

---

### 1. Main Problem
Students apply to multiple jobs and internships through different platforms (LinkedIn, career pages, placement portals, referrals). They lack a reliable, low-effort workflow for maintaining application information as it changes (from Applied to Assessment, Interview, Offer/Rejection). Spreadsheets quickly become obsolete, deadlines are missed, and conversion rates are invisible.

---

### 2. Target Users & Scope Decisions
- **Target Users**: Individual college students, pre-final-year, final-year, and fresh graduates.
- **MVP Scope Constraint**: Individual student accounts only. Exclude recruiters, placement officers, and college administrators.

---

### 3. Core Capabilities
1. **Centralized Application Management**: Company, role, type, URL, location, applied date, deadline, status, notes. Quick Add workflow.
2. **Lifecycle & History Tracking**: Statuses: `SAVED`, `APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`. Automatic status transition history logging.
3. **Smart Reminders & In-App Notifications**: Schedule assessment and interview deadlines; Spring Scheduler generates in-app notifications without duplicates.
4. **Progress Analytics**: Dashboard metrics (total, in progress, interviews, offers), status distribution charts, monthly trends, and conversion funnels.
5. **AI-Assisted Entry (P1)**: Paste job descriptions to extract company, role, type, location, skills, and deadlines via Gemini API.

---

### 4. Database Schema & Entities
#### A. AuthService (MySQL)
- Table `users`:
  - `id`: BIGINT AUTO_INCREMENT PRIMARY KEY
  - `name`: VARCHAR(100) NOT NULL
  - `email`: VARCHAR(150) NOT NULL UNIQUE
  - `password`: VARCHAR(255) NOT NULL (BCrypt hash)
  - `created_at`: TIMESTAMP DEFAULT CURRENT_TIMESTAMP

#### B. CareerTrackerService (MongoDB)
- Collection `applications`:
  - `_id`: String (ObjectId / UUID)
  - `userId`: Long (from JWT subject/claim)
  - `companyName`: String (required)
  - `jobRole`: String (required)
  - `jobType`: Enum (`INTERNSHIP`, `FULL_TIME`, `PART_TIME`)
  - `jobUrl`: String
  - `location`: String
  - `appliedDate`: LocalDate / String (ISO-8601)
  - `deadline`: LocalDate / String (ISO-8601)
  - `status`: Enum (`SAVED`, `APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`)
  - `notes`: String
  - `createdAt`: Instant
  - `updatedAt`: Instant

- Collection `application_history`:
  - `_id`: String
  - `userId`: Long
  - `applicationId`: String
  - `oldStatus`: Enum
  - `newStatus`: Enum
  - `changedAt`: Instant
  - `notes`: String

- Collection `reminders`:
  - `_id`: String
  - `userId`: Long
  - `applicationId`: String (optional/linked)
  - `title`: String
  - `reminderType`: Enum (`DEADLINE`, `INTERVIEW`, `ASSESSMENT`, `FOLLOW_UP`)
  - `reminderDate`: Instant
  - `completed`: Boolean
  - `notified`: Boolean

- Collection `notifications`:
  - `_id`: String
  - `userId`: Long
  - `reminderId`: String
  - `title`: String
  - `message`: String
  - `isRead`: Boolean
  - `createdAt`: Instant

---

### 5. API Endpoints
#### AuthService (Port 8081)
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

#### CareerTrackerService (Port 8082)
- Applications:
  - `POST /api/applications`
  - `GET /api/applications`
  - `GET /api/applications/{id}`
  - `PUT /api/applications/{id}`
  - `PATCH /api/applications/{id}/status`
  - `DELETE /api/applications/{id}`
  - `GET /api/applications/{id}/history`
- Reminders:
  - `POST /api/reminders`
  - `GET /api/reminders`
  - `GET /api/reminders/upcoming`
  - `PATCH /api/reminders/{id}`
  - `PATCH /api/reminders/{id}/complete`
  - `DELETE /api/reminders/{id}`
- Notifications:
  - `GET /api/notifications`
  - `PATCH /api/notifications/{id}/read`
  - `PATCH /api/notifications/read-all`
- Analytics:
  - `GET /api/analytics/overview`
  - `GET /api/analytics/status`
  - `GET /api/analytics/monthly`
  - `GET /api/analytics/conversion`
- AI (P1):
  - `POST /api/ai/parse-job`
  - `POST /api/ai/generate-followup`
