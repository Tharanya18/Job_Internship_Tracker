# Phase 1: Project Setup & Architecture Foundations — Execution Plan

## 1. Goal
Initialize the multi-project repository structure for **Smart Career Application Tracker**, establishing the two Spring Boot 3 backend services and the React + TypeScript frontend, fully configuring environment variables and dependencies, and verifying clean compilation and startup across all components.

---

## 2. Deliverables
- `/auth-service`: Maven-based Spring Boot 3 project configured for Port 8081, JPA, MySQL, JJWT, and Spring Security.
- `/career-tracker-service`: Maven-based Spring Boot 3 project configured for Port 8082, Spring Data MongoDB, JJWT, and Spring Security.
- `/frontend`: Vite-based React + TypeScript project configured with Tailwind CSS, React Router, Axios, and Lucide React.
- `/.env.example`: Root-level environment template documenting all runtime configuration variables.
- Service configuration templates:
  - `auth-service/src/main/resources/application.yml`
  - `career-tracker-service/src/main/resources/application.yml`
  - `frontend/.env.example`

---

## 3. Work Breakdown & Executable Tasks

### Task 1.1: Root Workspace & Environment Documentation (REQ-11)
- Create root directory structure:
  - `auth-service/`
  - `career-tracker-service/`
  - `frontend/`
- Create root `.env.example` documenting:
  ```env
  # AuthService (MySQL)
  AUTH_PORT=8081
  MYSQL_HOST=localhost
  MYSQL_PORT=3306
  MYSQL_DATABASE=career_auth_db
  MYSQL_USER=root
  MYSQL_PASSWORD=root
  JWT_SECRET=your_super_secret_256_bit_jwt_signing_key_change_in_production
  JWT_EXPIRATION_MS=86400000

  # CareerTrackerService (MongoDB)
  TRACKER_PORT=8082
  MONGODB_URI=mongodb://localhost:27017/career_tracker_db
  GEMINI_API_KEY=your_gemini_api_key_here

  # Frontend
  VITE_AUTH_API_URL=http://localhost:8081
  VITE_TRACKER_API_URL=http://localhost:8082
  ```

---

### Task 1.2: Initialize AuthService (Port 8081)
- Create `pom.xml` with:
  - Spring Boot 3.2.x (or 3.3.x)
  - Java 17
  - `spring-boot-starter-web`
  - `spring-boot-starter-data-jpa`
  - `spring-boot-starter-security`
  - `spring-boot-starter-validation`
  - `mysql-connector-j`
  - `lombok`
  - `jjwt-api`, `jjwt-impl`, `jjwt-jackson` (0.12.x)
  - `spring-boot-starter-test`
- Create standard directory hierarchy:
  - `src/main/java/com/smarttracker/auth/AuthServiceApplication.java`
  - `src/main/java/com/smarttracker/auth/config/`
  - `src/main/java/com/smarttracker/auth/controller/`
  - `src/main/java/com/smarttracker/auth/dto/`
  - `src/main/java/com/smarttracker/auth/entity/`
  - `src/main/java/com/smarttracker/auth/repository/`
  - `src/main/java/com/smarttracker/auth/service/`
  - `src/main/resources/application.yml`
- Configure `application.yml`:
  - `server.port: 8081`
  - DataSource with environment variable fallbacks
  - JPA Hibernate ddl-auto: `update`
  - JWT configuration (`jwt.secret`, `jwt.expiration-ms`)
- Implement a basic health/ping endpoint or verify Spring Boot application boot.

---

### Task 1.3: Initialize CareerTrackerService (Port 8082)
- Create `pom.xml` with:
  - Spring Boot 3.2.x (or 3.3.x)
  - Java 17
  - `spring-boot-starter-web`
  - `spring-boot-starter-data-mongodb`
  - `spring-boot-starter-security`
  - `spring-boot-starter-validation`
  - `lombok`
  - `jjwt-api`, `jjwt-impl`, `jjwt-jackson` (0.12.x)
  - `spring-boot-starter-test`
- Create standard directory hierarchy:
  - `src/main/java/com/smarttracker/tracker/CareerTrackerServiceApplication.java`
  - `src/main/java/com/smarttracker/tracker/config/`
  - `src/main/java/com/smarttracker/tracker/controller/`
  - `src/main/java/com/smarttracker/tracker/dto/`
  - `src/main/java/com/smarttracker/tracker/model/`
  - `src/main/java/com/smarttracker/tracker/repository/`
  - `src/main/java/com/smarttracker/tracker/service/`
  - `src/main/java/com/smarttracker/tracker/scheduler/`
  - `src/main/resources/application.yml`
- Configure `application.yml`:
  - `server.port: 8082`
  - MongoDB connection with environment variable fallbacks (`spring.data.mongodb.uri`)
  - JWT configuration (`jwt.secret`)
  - Gemini configuration placeholder (`gemini.api.key`)
- Implement application entry point with `@SpringBootApplication` and `@EnableScheduling`.

---

### Task 1.4: Initialize Frontend (React + TypeScript + Tailwind CSS)
- Scaffold Vite React + TypeScript structure in `/frontend`:
  - `package.json` with dependencies:
    - `react`, `react-dom`
    - `react-router-dom`
    - `axios`
    - `lucide-react`
    - `recharts`
    - `clsx`, `tailwind-merge`
    - Dev: `tailwindcss`, `postcss`, `autoprefixer`, `typescript`, `vite`
  - `vite.config.ts`
  - `tailwind.config.js` and `postcss.config.js`
  - `tsconfig.json`
  - `index.html`
  - `src/index.css` (Tailwind directives)
  - `src/main.tsx`
  - `src/App.tsx`
  - Directory structure:
    - `src/components/common/`
    - `src/components/dashboard/`
    - `src/components/applications/`
    - `src/components/reminders/`
    - `src/pages/`
    - `src/services/`
    - `src/context/`
    - `src/types/`
    - `src/utils/`
- Configure `frontend/.env.example`:
  ```env
  VITE_AUTH_API_URL=http://localhost:8081
  VITE_TRACKER_API_URL=http://localhost:8082
  ```

---

## 4. Dependencies & Prerequisites
- Java 17+ installed on developer environment
- Maven installed (`mvn`)
- Node.js & npm/pnpm installed
- MySQL running locally or Docker container accessible
- MongoDB running locally or MongoDB Atlas connection string

---

## 5. Verification Criteria
- [ ] `auth-service` root builds cleanly with `mvn clean compile -DskipTests`.
- [ ] `career-tracker-service` root builds cleanly with `mvn clean compile -DskipTests`.
- [ ] `frontend` compiles cleanly with `npm install` and `npm run build`.
- [ ] Port configurations match architectural specification:
  - `auth-service` -> 8081
  - `career-tracker-service` -> 8082
  - `frontend` -> Vite default (5173)
- [ ] `.env.example` documents all required parameters for all three services.
- [ ] Directory structures adhere strictly to modular conventions.
