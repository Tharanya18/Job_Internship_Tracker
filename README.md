# Smart Career Application Tracker 🚀

> A zero-trust, polyglot microservice application tracking and placement intelligence platform built for university students navigating internship and job searches.

[![Spring Boot](https://img.shields.io/badge/Spring_Boot-3.3.5-brightgreen.svg?logo=springboot)](https://spring.io/projects/spring-boot)
[![Java](https://img.shields.io/badge/Java-17-orange.svg?logo=openjdk)](https://adoptium.net/)
[![React](https://img.shields.io/badge/React-18.3.1-blue.svg?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue.svg?logo=typescript)](https://www.typescriptlang.org/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.0-green.svg?logo=mongodb)](https://www.mongodb.com/)
[![MySQL](https://img.shields.io/badge/MySQL-8.0-blue.svg?logo=mysql)](https://www.mysql.com/)
[![Gemini AI](https://img.shields.io/badge/Google_Gemini-1.5_Flash-purple.svg?logo=google)](https://deepmind.google/technologies/gemini/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED.svg?logo=docker)](https://www.docker.com/)

---

## 📌 Executive Summary

College students frequently apply to 50–100+ positions per recruitment cycle. Tracking via spreadsheets leads to missed assessment deadlines, forgotten interviews, and zero visibility into where their funnel is breaking down.

**Smart Career Application Tracker** solves this with an enterprise-grade polyglot microservice architecture featuring **AI Smart Fill**, **interactive Kanban management**, **append-only audit history**, **atomic reminder scheduling**, and **actionable conversion funnel analytics**.

---

## 🏛️ System Architecture

```text
                                  +---------------------------------+
                                  |       React 18 + Vite SPA       |
                                  |     (Port 5173 / Nginx 80)      |
                                  +----------------+----------------+
                                                   |
                     +-----------------------------+-----------------------------+
                     | (Port 8081)                                               | (Port 8082)
                     v                                                           v
        +--------------------------+                               +--------------------------+
        |       AuthService        |                               |   CareerTrackerService   |
        |  Spring Boot 3.3.5 / J17 |                               |  Spring Boot 3.3.5 / J17 |
        |  JWT HMAC-SHA256 Issuer  |                               | Zero-Trust JWT Scoping   |
        +-------------+------------+                               +-------------+------------+
                      |                                                          |
                      v                                                          +----------+--------------------+
        +--------------------------+                                             |                               |
        |      MySQL 8 Database    |                                             v                               v
        |  User Profiles & Auth    |                               +--------------------------+    +--------------------------+
        +--------------------------+                               |    MongoDB 7 Database    |    |     Google Gemini AI     |
                                                                   |  Applications, History,  |    |  Job Parsing & Outreach  |
                                                                   |  Reminders & Notifs      |    |  + Heuristic Fallback    |
                                                                   +--------------------------+    +--------------------------+
```

### Technology Matrix
| Component | Technology Stack | Key Responsibilities |
| :--- | :--- | :--- |
| **AuthService** | Spring Boot 3.3.5, Spring Security, Spring Data JPA, MySQL 8 | Relational user authentication, password hashing (BCrypt), HMAC-SHA256 JWT issuance |
| **CareerTrackerService** | Spring Boot 3.3.5, Spring Data MongoDB, Google Gemini REST API | Zero-trust token validation, application lifecycle, append-only history, atomic scheduler |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts | Interactive table & Kanban view, AI Smart Fill, reminder popovers, conversion funnel |
| **Databases** | MySQL 8 (Port 3306) + MongoDB 7 (Port 27017) | Polyglot persistence: ACID relational auth + flexible document application models |

---

## ✨ Core Features & Technical Highlights

### 1. 🤖 Dual AI Suite with Offline Resilience ([REQ-7, REQ-8, REQ-9])
- **AI Smart Fill:** Paste any unstructured job posting into Quick Add. Server-side Gemini extracts `companyName`, `jobRole`, `jobType`, `location`, `skills`, and `deadline`.
- **Zero API Key Exposure ([REQ-7]):** The Gemini API key is managed strictly on the server and is never passed to client bundles or logged.
- **Offline Heuristic Fallback ([REQ-9]):** If the Gemini key is missing, network drops, or rate limits occur, built-in regex heuristic parsing (`HeuristicJobParser.java`) activates automatically. The system **never throws HTTP 500**.
- **AI Recruiter Outreach Drafter:** Generates personalized cold outreach or interview follow-up emails across Formal, Casual, and Enthusiastic tones.

### 2. 🔒 Zero-Trust Cross-Tenant Security ([REQ-2])
- The backend **never** trusts client-supplied user IDs from request bodies or URL parameters.
- User identity is cryptographically resolved strictly from the verified JWT claims.
- Every MongoDB aggregation and query begins with `{ userId: currentUserId }`. Cross-user access returns HTTP 404 or 403.

### 3. 📜 Append-Only Status Audit History ([REQ-3])
- Every status update (`SAVED` $\rightarrow$ `APPLIED` $\rightarrow$ `ONLINE_ASSESSMENT` $\rightarrow$ `INTERVIEW` $\rightarrow$ `OFFER` $\rightarrow$ `REJECTED`) appends an immutable record with UTC timestamp and transition notes.
- Status history records cannot be modified or deleted via external APIs.

### 4. ⏰ Timezone-Aware Reminders & Atomic Notifications ([REQ-5, REQ-6])
- Reminders are stored as UTC `Instant` and converted to the student's local timezone.
- Automatic 24-hour pre-deadline alerts are created whenever an application has a future deadline.
- **Atomic Duplicate Prevention ([REQ-6]):** Background Spring Scheduler executes `mongoTemplate.findAndModify` querying `{ _id, notified: false }` with update `{ notified: true }`. Only the thread winning the atomic flip generates a notification.

### 5. 📊 Conversion Funnel & Pipeline Analytics
- 4-Stage Conversion Funnel: Applied $\rightarrow$ Online Assessment $\rightarrow$ Interview $\rightarrow$ Offer percentages.
- Recharts interactive Donut chart for status distributions and 6-month submission area chart.

---

## 🚀 Quickstart: One-Command Startup (Docker Compose)

Spin up the entire system (MySQL, MongoDB, AuthService, CareerTrackerService, and Frontend) with a single command:

```bash
# Clone the repository
git clone https://github.com/your-username/smart-career-tracker.git
cd smart-career-tracker

# Optional: Add your Gemini API key in .env (or run completely offline with heuristic fallback)
echo "GEMINI_API_KEY=your_gemini_api_key" > .env

# Launch full polyglot stack
docker compose up --build
```

**Access URLs:**
- **Frontend Web App:** [http://localhost:5173](http://localhost:5173)
- **AuthService API:** [http://localhost:8081](http://localhost:8081)
- **CareerTrackerService API:** [http://localhost:8082](http://localhost:8082)

---

## 💻 Manual Local Development Setup

### 1. Prerequisites
- **Java 17+** & **Maven 3.8+**
- **Node.js 20+** & **npm 10+**
- **MySQL 8** running on `localhost:3306` (`root` / `root`)
- **MongoDB 7** running on `localhost:27017`

### 2. Start AuthService (Port 8081)
```bash
cd auth-service
mvn spring-boot:run
```

### 3. Start CareerTrackerService (Port 8082)
```bash
cd career-tracker-service
mvn spring-boot:run
```

### 4. Start Frontend (Port 5173)
```bash
cd frontend
npm install
npm run dev
```

---

## 🎭 Demo Data Seeding & Presentation

### Option 1: 1-Click In-App Seeder
1. Log in or create a student account.
2. In the Dashboard header (or empty state banner), click **"Load Demo Portfolio"**.
3. Instantly injects 8 curated applications (Google, Amazon, Stripe, Microsoft, Zoho, Infosys, Freshworks, Atlassian) complete with status histories, approaching deadlines, and pre-scheduled reminders.

### Option 2: Standalone CLI Script
```bash
node scripts/seed-demo.js
```
Creates demo student `demo@smarttracker.com` (password: `Demo@12345`).

### 🎬 Live Demo Script
For judges and live presentations, refer to the step-by-step 4-minute presentation guide:  
👉 [DEMO_SCRIPT.md](file:///c:/Users/senth/Project/DEMO_SCRIPT.md)

---

## 🧪 Testing & Verification

### Run Backend Automated Test Suite (27/27 Tests)
```bash
mvn -f career-tracker-service/pom.xml test
mvn -f auth-service/pom.xml test
```

### Run Frontend Production Build
```bash
npm --prefix frontend run build
```

### Run Cross-Service Integration & Security Suite ([REQ-10])
```bash
node scripts/test-e2e.js
```

---

## 🌐 Production Cloud Deployment Guide

For step-by-step deployment instructions covering **Vercel** (Frontend), **Render / Railway** (Spring Boot Microservices), **MongoDB Atlas**, and **MySQL**, see:  
👉 [DEPLOYMENT.md](file:///c:/Users/senth/Project/DEPLOYMENT.md)

---

## 📄 License
MIT License. Developed for University Placement Tracking & Career Management.
