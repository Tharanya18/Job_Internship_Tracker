# Smart Career Application Tracker

## 1. Project Definition
- **Name:** Smart Career Application Tracker
- **Type:** Personal Career Application Management System (Hackathon MVP)
- **Tagline:** A centralized, intelligent platform that helps students organize job and internship applications, track changing lifecycle stages, manage deadlines, and measure job-search performance without manual spreadsheet maintenance.
- **Core Scope:** Strictly individual student accounts. No recruiters, no placement officers, no job scraping, no complete job portal bloat.

## 2. Problem Statement & Value Proposition
- **Problem:** Students apply to multiple companies across disparate portals (LinkedIn, career sites, college portals, referrals). Managing changing application states (`Applied` -> `Online Assessment` -> `Interview` -> `Offer` / `Rejected`), tracking assessment deadlines, and monitoring conversion rates across spreadsheets, emails, and notes leads to dropped deadlines, forgotten applications, and stale data.
- **Solution:** A low-friction, centralized tracking system featuring a Quick Add workflow, automatic status history logging, automated reminder generation, progress analytics, and optional AI-assisted job description parsing.

## 3. Approved Technical Architecture
- **AuthService (Port 8081):**
  - **Framework:** Java 17 + Spring Boot 3.x
  - **Security:** Spring Security + JWT generation (HMAC-SHA256 secret key), BCrypt password hashing
  - **Database:** MySQL (relational storage for user accounts: `id`, `name`, `email`, `password`, `created_at`)
  - **ORM:** Spring Data JPA + Hibernate
- **CareerTrackerService (Port 8082):**
  - **Framework:** Java 17 + Spring Boot 3.x
  - **Security:** Spring Security + Stateless JWT validation filter (extracts `userId` from claims; frontend `userId` is never trusted)
  - **Database:** MongoDB (document storage for flexible schemas: `applications`, `application_history`, `reminders`, `notifications`)
  - **Data Layer:** Spring Data MongoDB
  - **Scheduling:** Spring Scheduler (`@EnableScheduling`, cron-based reminder-to-notification generation)
  - **AI Integration (P1):** Gemini REST Client via structured JSON prompting
- **Frontend:**
  - **Framework:** React 18 / 19 + TypeScript + Vite
  - **Styling:** Tailwind CSS + Lucide React icons
  - **Routing:** React Router v6
  - **State & Forms:** Context API, React Hook Form + Zod
  - **Charts:** Recharts
  - **HTTP Clients:** Dual Axios instances (`authClient` -> `localhost:8081`, `trackerClient` -> `localhost:8082`) with JWT interceptors

## 4. Key Architectural Decisions & Invariants
1. **Two Services Only:** No microservice sprawl, no Eureka discovery, no API Gateway, no Kafka, no Redis. Both services communicate with the frontend directly.
2. **User Data Isolation:** Every query in `CareerTrackerService` enforces `userId` extracted strictly from the validated JWT token.
3. **Dual Database Separation:** MySQL handles transactional auth data; MongoDB handles high-volume application lifecycle documents.
4. **Resilient AI Fallback:** The application functions 100% manually. If the Gemini API fails or is unconfigured, users can seamlessly enter job details manually.
