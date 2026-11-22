# Phase 1 Research: Project Setup & Architecture Foundations

## Domain & Stack Overview
Smart Career Application Tracker requires three distinct applications orchestrated in one repository:
1. **AuthService:** Spring Boot 3.2.x / 3.3.x, Java 17, Spring Data JPA, Spring Security, MySQL Connector, JJWT (io.jsonwebtoken 0.12.x), Lombok. Runs on port 8081.
2. **CareerTrackerService:** Spring Boot 3.2.x / 3.3.x, Java 17, Spring Data MongoDB, Spring Security, JJWT (io.jsonwebtoken 0.12.x), Lombok. Runs on port 8082.
3. **Frontend:** React 18/19, TypeScript, Vite, Tailwind CSS v3, Lucide React, Axios, React Router v6, Recharts. Runs on port 5173 (or default Vite port).

## Critical Implementation Notes
- **Lombok & Java 17:** Requires standard annotation processor configuration in Maven compiler plugin.
- **Spring Boot 3 Security & JJWT:** Spring Security 6 uses `SecurityFilterChain` bean with lambda DSL (`http.csrf(csrf -> csrf.disable()).authorizeHttpRequests(...)`). JJWT 0.12.x separates API, IMPL, and JACKSON artifacts.
- **Port Isolation:** `auth-service` must default to port 8081; `career-tracker-service` must default to port 8082.
- **Environment Parity:** Both backend services need environment variable fallbacks in `application.yml` (`${MYSQL_HOST:localhost}`, `${MONGODB_URI:mongodb://localhost:27017/career_tracker_db}`, etc.) to support local development and containerized production runs.
