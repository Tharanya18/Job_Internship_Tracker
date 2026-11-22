---
phase: 03-career-tracker-service-core
plan: 01
title: CareerTrackerService Core (MongoDB, Data Isolation & History)
wave: 1
dependencies:
  - 02-auth-service-development
context: 03-CONTEXT.md
autonomous: true
files_to_modify:
  - career-tracker-service/src/main/java/com/smarttracker/tracker/security/UserPrincipal.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/security/JwtTokenProvider.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/security/JwtAuthenticationFilter.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/security/CustomAuthenticationEntryPoint.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/config/SecurityConfig.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/model/ApplicationStatus.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/model/JobType.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/model/Application.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/model/ApplicationHistory.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/repository/ApplicationRepository.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/repository/ApplicationHistoryRepository.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/dto/CreateApplicationRequest.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/dto/UpdateApplicationRequest.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/dto/UpdateStatusRequest.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/dto/DeleteApplicationRequest.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/dto/ApplicationResponse.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/dto/ApplicationHistoryResponse.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/dto/ErrorResponse.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/exception/ResourceNotFoundException.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/exception/GlobalExceptionHandler.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/service/ApplicationService.java
  - career-tracker-service/src/main/java/com/smarttracker/tracker/controller/ApplicationController.java
  - career-tracker-service/src/test/java/com/smarttracker/tracker/ApplicationServiceTest.java
  - career-tracker-service/src/test/java/com/smarttracker/tracker/JwtTokenProviderTest.java
---

# Plan 01: CareerTrackerService Core (MongoDB, Data Isolation & History)

## Objective
Implement core application tracking, immutable status history, and strict user data isolation in `career-tracker-service` (Port 8082) using Spring Data MongoDB and stateless JWT authentication. Incorporates locked decisions from `03-CONTEXT.md` (initial history milestone on creation, permanent audit history retention with reason on deletion, flexible pagination).

## Execution Tasks

<task id="3.1">
<title>Stateless JWT Security Filter & Context Setup (REQ-1 & REQ-2)</title>
<description>
1. Create `UserPrincipal.java`: Holds `userId` (Long) and `email` (String).
2. Create `JwtTokenProvider.java`:
   - Validates incoming token using shared `jwt.secret` (HMAC-SHA256).
   - Extracts `userId` and `email` (subject) claims.
   - Handles token expiration and signature exceptions.
3. Create `JwtAuthenticationFilter.java`:
   - Intercepts requests, extracts Bearer token, validates with `JwtTokenProvider`.
   - Populates `SecurityContextHolder` with authenticated `UserPrincipal`.
4. Create `CustomAuthenticationEntryPoint.java`:
   - Returns structured HTTP 401 JSON (`ErrorResponse`) for unauthenticated access.
5. Update `SecurityConfig.java`:
   - Configure stateless session policy.
   - Permit `/actuator/**` and `/error`.
   - Require authentication for `/api/**`.
   - Add `JwtAuthenticationFilter` before `UsernamePasswordAuthenticationFilter`.
</description>
</task>

<task id="3.2">
<title>MongoDB Models, Enums & Compound Indexing (REQ-3 & REQ-4)</title>
<description>
1. Create Enums:
   - `ApplicationStatus.java`: `SAVED`, `APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`.
   - `JobType.java`: `INTERNSHIP`, `FULL_TIME`, `PART_TIME`.
2. Create `Application.java` document (`applications` collection):
   - `@Id String id`
   - `Long userId`
   - `String companyName` (required)
   - `String jobRole` (required)
   - `JobType jobType`
   - `String jobUrl`
   - `String location`
   - `LocalDate appliedDate`
   - `LocalDate deadline`
   - `ApplicationStatus status` (default `APPLIED`)
   - `String notes`
   - `Instant createdAt`, `Instant updatedAt`
   - Compound indexes: `{userId: 1, status: 1}`, `{userId: 1, deadline: 1}`, `{userId: 1, updatedAt: -1}`.
3. Create `ApplicationHistory.java` document (`application_history` collection):
   - `@Id String id`
   - `Long userId`
   - `String applicationId`
   - `ApplicationStatus oldStatus`
   - `ApplicationStatus newStatus`
   - `String notes`
   - `String companyName` (audit snapshot)
   - `String jobRole` (audit snapshot)
   - `Instant changedAt`
   - Compound index: `{userId: 1, applicationId: 1, changedAt: 1}`.
</description>
</task>

<task id="3.3">
<title>Repositories & DTO Layer</title>
<description>
1. Create `ApplicationRepository.java`:
   - `Optional<Application> findByIdAndUserId(String id, Long userId)`
   - `List<Application> findByUserIdOrderByUpdatedAtDesc(Long userId)`
   - `void deleteByIdAndUserId(String id, Long userId)`
   - Custom dynamic query support (by `userId` + optional `status`, `jobType`, and text `search`).
2. Create `ApplicationHistoryRepository.java`:
   - `List<ApplicationHistory> findByApplicationIdAndUserIdOrderByChangedAtAsc(String applicationId, Long userId)`
   - Strictly append-only (no update or delete methods).
3. Create Request & Response DTOs:
   - `CreateApplicationRequest.java` (`companyName` @NotBlank, `jobRole` @NotBlank, `jobType`, `jobUrl`, `location`, `appliedDate`, `deadline`, `status`, `notes`)
   - `UpdateApplicationRequest.java`
   - `UpdateStatusRequest.java` (`newStatus` @NotNull, `notes`)
   - `DeleteApplicationRequest.java` (`reason` String)
   - `ApplicationResponse.java`
   - `ApplicationHistoryResponse.java`
   - `ErrorResponse.java`
</description>
</task>

<task id="3.4">
<title>ApplicationService & ApplicationController (REQ-2, REQ-3, and Locked Decisions)</title>
<description>
1. Create `ResourceNotFoundException.java` and `GlobalExceptionHandler.java`.
2. Implement `ApplicationService.java`:
   - `createApplication(CreateApplicationRequest req, Long userId)`:
     - Saves `Application` document with `userId = currentUserId`.
     - Automatically logs initial `ApplicationHistory` (`oldStatus = null`, `newStatus = app.getStatus()`, `notes = "Application created"`).
     - Returns `ApplicationResponse`.
   - `getApplications(Long userId, ApplicationStatus status, JobType jobType, String search, Integer page, Integer size)`:
     - Applies flexible pagination: returns `Page<ApplicationResponse>` if page & size provided, or `List<ApplicationResponse>` if omitted.
   - `getApplicationById(String id, Long userId)`:
     - Uses `findByIdAndUserId(id, userId)`. Throws `ResourceNotFoundException` if missing or belongs to another user.
   - `updateApplication(String id, UpdateApplicationRequest req, Long userId)`:
     - Updates editable fields on owned application.
   - `updateStatus(String id, UpdateStatusRequest req, Long userId)`:
     - Updates application status and `updatedAt`.
     - Appends new `ApplicationHistory` document (`oldStatus`, `newStatus`, `notes`, `changedAt = Instant.now()`).
   - `deleteApplication(String id, String reason, Long userId)`:
     - Finds application by `{id, userId}`.
     - Logs final audit history record with deletion reason and snapshot (`companyName`, `jobRole`).
     - Deletes the application document while permanently retaining the history records.
   - `getApplicationHistory(String id, Long userId)`:
     - Returns chronological list of history milestones for the application.
3. Implement `ApplicationController.java`:
   - Exposes REST endpoints on `/api/applications` with `@AuthenticationPrincipal UserPrincipal principal`.
</description>
</task>

<task id="3.5">
<title>Automated Integration & User Data Isolation Tests (REQ-10)</title>
<description>
1. Create `JwtTokenProviderTest.java`:
   - Verifies token validation and `userId` / `email` extraction.
2. Create `ApplicationServiceTest.java`:
   - Verifies application creation logs initial history record.
   - Verifies status updates append new immutable history record.
   - Verifies deletion retains history records with deletion reason.
   - Verifies strict user isolation: User A cannot read, update, or delete User B's applications (throws `ResourceNotFoundException`).
</description>
</task>

## Verification
- `mvn -f career-tracker-service/pom.xml test` compiles and passes all unit and isolation tests.
- Status updates append an immutable `ApplicationHistory` document without altering previous entries.
- Cross-user access returns HTTP 404 Not Found.
- Application deletion permanently retains audit history with reason.
