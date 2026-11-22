---
phase: 02-auth-service-development
plan: 01
title: AuthService Development (MySQL + Secure JWT)
wave: 1
dependencies:
  - 01-project-setup-architecture-foundations
context: 02-CONTEXT.md
autonomous: true
files_to_modify:
  - auth-service/src/main/java/com/smarttracker/auth/entity/User.java
  - auth-service/src/main/java/com/smarttracker/auth/repository/UserRepository.java
  - auth-service/src/main/java/com/smarttracker/auth/dto/RegisterRequest.java
  - auth-service/src/main/java/com/smarttracker/auth/dto/LoginRequest.java
  - auth-service/src/main/java/com/smarttracker/auth/dto/AuthResponse.java
  - auth-service/src/main/java/com/smarttracker/auth/dto/UserResponse.java
  - auth-service/src/main/java/com/smarttracker/auth/dto/ErrorResponse.java
  - auth-service/src/main/java/com/smarttracker/auth/security/JwtService.java
  - auth-service/src/main/java/com/smarttracker/auth/security/JwtAuthenticationFilter.java
  - auth-service/src/main/java/com/smarttracker/auth/security/CustomAuthenticationEntryPoint.java
  - auth-service/src/main/java/com/smarttracker/auth/config/SecurityConfig.java
  - auth-service/src/main/java/com/smarttracker/auth/service/AuthService.java
  - auth-service/src/main/java/com/smarttracker/auth/controller/AuthController.java
  - auth-service/src/main/java/com/smarttracker/auth/exception/GlobalExceptionHandler.java
  - auth-service/src/main/java/com/smarttracker/auth/exception/UserAlreadyExistsException.java
  - auth-service/src/test/java/com/smarttracker/auth/AuthControllerTest.java
  - auth-service/src/test/java/com/smarttracker/auth/JwtServiceTest.java
---

# Plan 01: AuthService Development (MySQL + Secure JWT)

## Objective
Implement complete authentication, registration, password hashing (BCrypt), and cryptographically secure JWT issuance and verification for `auth-service` (Port 8081). Guarantee user data isolation by ensuring JWT tokens securely carry the `userId` claim. Incorporates locked decisions from `02-CONTEXT.md` (Strict password policy, no auto-seeding, full AuthResponse envelope).

## Execution Tasks

<task id="2.1">
<title>User Entity, DTOs & Repository Layer</title>
<description>
1. Create `User.java` entity mapped to `users` table:
   - `id`: `BIGINT AUTO_INCREMENT PRIMARY KEY`
   - `name`: `VARCHAR(100)` not null
   - `email`: `VARCHAR(150)` not null unique
   - `password`: `VARCHAR(255)` not null (stores BCrypt hash)
   - `createdAt`: `TIMESTAMP` defaulting to current time (`Instant` / `LocalDateTime`)
2. Create `UserRepository.java`:
   - `Optional<User> findByEmail(String email)`
   - `boolean existsByEmail(String email)`
3. Create standard DTOs:
   - `RegisterRequest.java` (`name` @NotBlank, `email` @Email @NotBlank, `password` @NotBlank with strict validation: minimum 8 chars, >=1 uppercase, >=1 digit, >=1 special character)
   - `LoginRequest.java` (`email` @Email @NotBlank, `password` @NotBlank)
   - `AuthResponse.java` (`token`, `type`="Bearer", `expiresIn`, `user` UserResponse)
   - `UserResponse.java` (`id`, `name`, `email`, `createdAt`)
   - `ErrorResponse.java` (`timestamp`, `status`, `error`, `message`, `path`, optional `fieldErrors`)
</description>
</task>

<task id="2.2">
<title>Secure JWT Service & Expiration Handling (REQ-1)</title>
<description>
Create `JwtService.java`:
- Retrieve `jwt.secret` (256-bit+ HMAC key) and `jwt.expiration-ms` (default 86400000 ms = 24h) from environment.
- Method `generateToken(User user)`:
  - Subject: `user.getEmail()`
  - Claim: `"userId"` -> `user.getId()`
  - `issuedAt`: `Date(System.currentTimeMillis())`
  - `expiration`: `Date(System.currentTimeMillis() + expirationMs)`
  - Signs with HMAC-SHA256 (`Keys.hmacShaKeyFor`).
- Method `validateToken(String token)`:
  - Verifies signature and expiration using `Jwts.parser().verifyWith(key).build().parseSignedClaims(token)`.
  - Catches `ExpiredJwtException`, `MalformedJwtException`, `SecurityException`, `IllegalArgumentException`.
- Methods `extractEmail(String token)` and `extractUserId(String token)`.
</description>
</task>

<task id="2.3">
<title>Spring Security Filter Chain & Stateless Bearer Authentication</title>
<description>
1. Create `JwtAuthenticationFilter.java`:
   - Intercepts requests, extracts `Authorization: Bearer <token>`.
   - Validates token with `JwtService`.
   - Creates `UsernamePasswordAuthenticationToken` with user details/claims and sets into `SecurityContextHolder`.
2. Create `CustomAuthenticationEntryPoint.java`:
   - Returns standardized HTTP 401 JSON (`ErrorResponse`) instead of redirecting or HTML.
3. Update `SecurityConfig.java`:
   - Stateless session management.
   - Permit `/api/auth/register`, `/api/auth/login`, `/error`, `/actuator/**`.
   - Require authentication for `/api/auth/me`.
   - Register `JwtAuthenticationFilter` before `UsernamePasswordAuthenticationFilter`.
   - Register `BCryptPasswordEncoder` bean (strength >= 10).
</description>
</task>

<task id="2.4">
<title>AuthService, AuthController & Global Exception Handling</title>
<description>
1. Create `UserAlreadyExistsException.java`.
2. Create `AuthService.java`:
   - `register(RegisterRequest request)`:
     - Check `userRepository.existsByEmail(request.getEmail())` -> throw `UserAlreadyExistsException` if exists.
     - Hash password using `passwordEncoder.encode(request.getPassword())`.
     - Save user entity.
     - Generate JWT token via `jwtService.generateToken(user)`.
     - Return full `AuthResponse` (`token`, `expiresIn`, `user`).
   - `login(LoginRequest request)`:
     - Find user by email or throw `BadCredentialsException`.
     - Verify password using `passwordEncoder.matches(request.getPassword(), user.getPassword())`.
     - Generate JWT token.
     - Return full `AuthResponse` (`token`, `expiresIn`, `user`).
   - `getCurrentUser(String email)`:
     - Fetch user entity and return `UserResponse`.
3. Create `AuthController.java`:
   - `POST /api/auth/register` (returns 201 Created with `AuthResponse`)
   - `POST /api/auth/login` (returns 200 OK with `AuthResponse`)
   - `GET /api/auth/me` (returns 200 OK with `UserResponse` from authenticated `Principal`)
4. Create `GlobalExceptionHandler.java`:
   - `@ExceptionHandler(MethodArgumentNotValidException.class)` -> 400 Bad Request with field errors map
   - `@ExceptionHandler(BadCredentialsException.class)` -> 401 Unauthorized
   - `@ExceptionHandler(UserAlreadyExistsException.class)` -> 409 Conflict
   - `@ExceptionHandler(Exception.class)` -> 500 Internal Server Error
</description>
</task>

<task id="2.5">
<title>Automated Integration & Security Tests</title>
<description>
1. Create `JwtServiceTest.java`:
   - Verify token generation, claim extraction (`userId`, `email`), expiration date math.
   - Verify tampered token signature failure.
   - Verify expired token handling.
2. Create `AuthControllerTest.java` (MockMvc):
   - Test successful registration with strict password returns 201 with token and user profile.
   - Test registration with weak password (missing digit/special char) returns 400 Bad Request.
   - Test duplicate email registration returns 409 Conflict.
   - Test successful login returns 200 with token and user profile.
   - Test login with invalid password returns 401 Unauthorized.
   - Test `GET /api/auth/me` with valid Bearer token returns 200 with user profile.
   - Test `GET /api/auth/me` without token returns 401 Unauthorized.
   - Test `GET /api/auth/me` with malformed/tampered token returns 401 Unauthorized.
</description>
</task>

## Verification
- `mvn -f auth-service/pom.xml test` compiles and passes all integration and security tests.
- Registration returns valid HTTP 201 with token containing `userId` and user profile.
- Duplicate registration returns HTTP 409 Conflict.
- Login with correct password returns HTTP 200; invalid credentials return HTTP 401.
- `GET /api/auth/me` verifies Bearer token extraction and user profile retrieval.
