---
phase: 01-project-setup-architecture-foundations
plan: 01
title: Multi-Project Workspace Setup & Architecture Foundations
wave: 1
dependencies: []
autonomous: true
files_to_modify:
  - .env.example
  - auth-service/pom.xml
  - auth-service/src/main/resources/application.yml
  - auth-service/src/main/java/com/smarttracker/auth/AuthServiceApplication.java
  - career-tracker-service/pom.xml
  - career-tracker-service/src/main/resources/application.yml
  - career-tracker-service/src/main/java/com/smarttracker/tracker/CareerTrackerServiceApplication.java
  - frontend/package.json
  - frontend/vite.config.ts
  - frontend/tsconfig.json
  - frontend/tailwind.config.js
  - frontend/postcss.config.js
  - frontend/index.html
  - frontend/src/index.css
  - frontend/src/main.tsx
  - frontend/src/App.tsx
  - frontend/.env.example
---

# Plan 01: Multi-Project Workspace Setup & Architecture Foundations

## Objective
Establish the foundational multi-project structure for the Smart Career Application Tracker. Scaffold and configure `auth-service` (Spring Boot 3 + MySQL, Port 8081), `career-tracker-service` (Spring Boot 3 + MongoDB, Port 8082), and `frontend` (React + TypeScript + Tailwind CSS via Vite). Document environment configurations across all services in `.env.example`.

## Execution Tasks

<task id="1.1">
<title>Root Environment Configuration & Directory Scaffold</title>
<description>
Create the root directories `auth-service`, `career-tracker-service`, and `frontend`.
Create `.env.example` at the repository root capturing:
- `AUTH_PORT=8081`
- `SPRING_DATASOURCE_URL=jdbc:mysql://localhost:3306/career_auth_db?createDatabaseIfNotExist=true&useSSL=false`
- `SPRING_DATASOURCE_USERNAME=root`
- `SPRING_DATASOURCE_PASSWORD=root`
- `JWT_SECRET=your_super_secret_256_bit_jwt_signing_key_change_in_production`
- `JWT_EXPIRATION_MS=86400000`
- `TRACKER_PORT=8082`
- `SPRING_DATA_MONGODB_URI=mongodb://localhost:27017/career_tracker_db`
- `GEMINI_API_KEY=your_gemini_api_key_here`
- `VITE_AUTH_API_URL=http://localhost:8081`
- `VITE_TRACKER_API_URL=http://localhost:8082`
</description>
</task>

<task id="1.2">
<title>Scaffold & Configure AuthService (Port 8081)</title>
<description>
Create Maven `pom.xml` in `auth-service/`:
- Spring Boot 3.3.5
- Java 17
- Dependencies: `spring-boot-starter-web`, `spring-boot-starter-data-jpa`, `spring-boot-starter-security`, `spring-boot-starter-validation`, `mysql-connector-j`, `lombok`, `jjwt-api` (0.12.6), `jjwt-impl` (0.12.6), `jjwt-jackson` (0.12.6), `spring-boot-starter-test`.
Create package directory `auth-service/src/main/java/com/smarttracker/auth/`:
- `AuthServiceApplication.java` with `@SpringBootApplication`.
- `config/SecurityConfig.java` permits all requests for the initial boot check.
Create `auth-service/src/main/resources/application.yml`:
- Set `server.port: ${AUTH_PORT:8081}`
- Configure MySQL datasource using environment variables with local defaults.
- Set JPA properties (`hibernate.ddl-auto: update`, dialect).
- Set `jwt.secret` and `jwt.expiration-ms`.
</description>
</task>

<task id="1.3">
<title>Scaffold & Configure CareerTrackerService (Port 8082)</title>
<description>
Create Maven `pom.xml` in `career-tracker-service/`:
- Spring Boot 3.3.5
- Java 17
- Dependencies: `spring-boot-starter-web`, `spring-boot-starter-data-mongodb`, `spring-boot-starter-security`, `spring-boot-starter-validation`, `lombok`, `jjwt-api` (0.12.6), `jjwt-impl` (0.12.6), `jjwt-jackson` (0.12.6), `spring-boot-starter-test`.
Create package directory `career-tracker-service/src/main/java/com/smarttracker/tracker/`:
- `CareerTrackerServiceApplication.java` with `@SpringBootApplication` and `@EnableScheduling`.
- `config/SecurityConfig.java` initial security configuration.
Create `career-tracker-service/src/main/resources/application.yml`:
- Set `server.port: ${TRACKER_PORT:8082}`
- Configure `spring.data.mongodb.uri: ${SPRING_DATA_MONGODB_URI:mongodb://localhost:27017/career_tracker_db}`.
- Configure `jwt.secret`.
- Configure `gemini.api.key`.
</description>
</task>

<task id="1.4">
<title>Scaffold & Configure Frontend (React + TypeScript + Tailwind CSS)</title>
<description>
Create Vite React TypeScript application in `frontend/`:
- `package.json` with React 18, React DOM, `react-router-dom`, `axios`, `lucide-react`, `recharts`, `clsx`, `tailwind-merge`. Dev: `vite`, `typescript`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `tailwindcss`, `postcss`, `autoprefixer`.
- `vite.config.ts`, `tsconfig.json`, `tailwind.config.js`, `postcss.config.js`.
- `index.html` titled "Smart Career Application Tracker".
- `src/index.css` with `@tailwind base; @tailwind components; @tailwind utilities;`.
- `src/main.tsx` and `src/App.tsx`.
- Create placeholder directory structure for pages, components, services, types, and context.
- Create `frontend/.env.example` with `VITE_AUTH_API_URL` and `VITE_TRACKER_API_URL`.
</description>
</task>

## Verification
- Both `auth-service` and `career-tracker-service` have correct `pom.xml` files with required dependencies.
- Ports 8081 and 8082 are explicitly mapped.
- Frontend includes Tailwind, Axios, Lucide, Recharts, and React Router.
- All environment variables are documented in `.env.example`.
