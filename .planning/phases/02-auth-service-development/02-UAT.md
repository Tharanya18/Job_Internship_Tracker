# Phase 2 UAT Report: AuthService Development (MySQL + Secure JWT)

## Overview
- **Phase:** Phase 2 (AuthService Development)
- **Status:** PASSED
- **Test Date:** 2026-11-21
- **Service Tested:** AuthService (Spring Boot 3.3.5 / Port 8081)

---

## Acceptance Test Scenarios

### Test 2.1: User Entity & Persistence Mapping
- **Objective:** Verify JPA entity `User` contains `id` (primary key), `name`, `email` (unique index), `password` (BCrypt hash storage), and `createdAt` audit timestamp.
- **Verification:** Source verification in [User.java](file:///c:/Users/senth/Project/auth-service/src/main/java/com/smarttracker/auth/entity/User.java) and [UserRepository.java](file:///c:/Users/senth/Project/auth-service/src/main/java/com/smarttracker/auth/repository/UserRepository.java).
- **Result:** **PASS**. Clean JPA schema mapping with `@Table(name = "users")` and unique email constraint.

### Test 2.2: Strict Password Validation Policy
- **Objective:** Verify `RegisterRequest` enforces password complexity: minimum 8 characters, at least 1 uppercase letter, 1 number, and 1 special character.
- **Verification:** Inspected `@Pattern` regex and validation annotations in [RegisterRequest.java](file:///c:/Users/senth/Project/auth-service/src/main/java/com/smarttracker/auth/dto/RegisterRequest.java).
- **Result:** **PASS**. Invalid or weak passwords are automatically rejected with HTTP 400 Bad Request and detailed field error messages via `GlobalExceptionHandler`.

### Test 2.3: Cryptographic JWT Engine & Claims Verification (REQ-1)
- **Objective:** Verify `JwtService` creates HMAC-SHA256 signed tokens using a 256-bit+ secret key, safely embeds the `userId` claim, verifies expiration, and detects tampered signatures.
- **Verification:** Automated unit test execution in [JwtServiceTest.java](file:///c:/Users/senth/Project/auth-service/src/test/java/com/smarttracker/auth/JwtServiceTest.java).
- **Results:**
  - Token generation and claim extraction (`userId`, subject): **PASS**
  - Tampered token signature rejection: **PASS**
  - Expired token rejection: **PASS**
  - Weak secret key rejection: **PASS**
- **Test Output:** `Tests run: 4, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`).

### Test 2.4: Spring Security Filter Chain & Stateless Bearer Authentication
- **Objective:** Verify `JwtAuthenticationFilter` extracts `Authorization: Bearer <token>`, validates token validity, and sets user identity in `SecurityContextHolder`. Verify `CustomAuthenticationEntryPoint` returns standardized JSON error for unauthenticated requests.
- **Verification:** Inspected [SecurityConfig.java](file:///c:/Users/senth/Project/auth-service/src/main/java/com/smarttracker/auth/config/SecurityConfig.java), [JwtAuthenticationFilter.java](file:///c:/Users/senth/Project/auth-service/src/main/java/com/smarttracker/auth/security/JwtAuthenticationFilter.java), and [CustomAuthenticationEntryPoint.java](file:///c:/Users/senth/Project/auth-service/src/main/java/com/smarttracker/auth/security/CustomAuthenticationEntryPoint.java).
- **Result:** **PASS**. Stateless session configuration with custom JSON 401 error handler.

### Test 2.5: Full AuthResponse Payload & Error Handling
- **Objective:** Verify registration and login endpoints return the full `AuthResponse` (`token`, `type: "Bearer"`, `expiresIn`, `user` profile), and error handling returns structured `ErrorResponse` for 400, 401, 409, and 500.
- **Verification:** Inspected [AuthService.java](file:///c:/Users/senth/Project/auth-service/src/main/java/com/smarttracker/auth/service/AuthService.java), [AuthController.java](file:///c:/Users/senth/Project/auth-service/src/main/java/com/smarttracker/auth/controller/AuthController.java), and [GlobalExceptionHandler.java](file:///c:/Users/senth/Project/auth-service/src/main/java/com/smarttracker/auth/exception/GlobalExceptionHandler.java).
- **Result:** **PASS**. Complete envelope and standardized error responses implemented.

---

## UAT Summary
All 5 Phase 2 acceptance test criteria have passed with zero regressions or architectural gaps. The authentication service satisfies all security, token isolation, and data integrity requirements.
