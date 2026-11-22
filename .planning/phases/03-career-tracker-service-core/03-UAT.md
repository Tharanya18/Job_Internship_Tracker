# Phase 3 UAT Report: CareerTrackerService Core

## Overview
- **Phase:** Phase 3 (CareerTrackerService Core - MongoDB, Data Isolation & History)
- **Status:** PASSED
- **Test Date:** 2026-11-21
- **Service Tested:** CareerTrackerService (Spring Boot 3.3.5 / Port 8082)

---

## Acceptance Test Scenarios

### Test 3.1: Stateless JWT Token Verification & Claim Extraction (REQ-1)
- **Objective:** Verify `JwtTokenProvider` and `JwtAuthenticationFilter` validate HMAC-SHA256 tokens using the shared `jwt.secret`, extract `userId` and `email` claims without database lookups, reject expired or tampered signatures, and return structured HTTP 401 on unauthenticated requests.
- **Verification:** Unit tests in [JwtTokenProviderTest.java](file:///c:/Users/senth/Project/career-tracker-service/src/test/java/com/smarttracker/tracker/JwtTokenProviderTest.java).
- **Results:**
  - Valid token extraction of `userId` and `email`: **PASS**
  - Expired token rejection: **PASS**
  - Tampered signature rejection: **PASS**
- **Test Output:** `Tests run: 3, Failures: 0, Errors: 0, Skipped: 0` (`BUILD SUCCESS`).

### Test 3.2: MongoDB Indexing & Model Structure (REQ-4)
- **Objective:** Verify `Application` and `ApplicationHistory` documents define required compound indexes for high-performance query execution and sorting.
- **Verification:** Inspected `@CompoundIndexes` and `@Indexed` annotations on [Application.java](file:///c:/Users/senth/Project/career-tracker-service/src/main/java/com/smarttracker/tracker/model/Application.java) and [ApplicationHistory.java](file:///c:/Users/senth/Project/career-tracker-service/src/main/java/com/smarttracker/tracker/model/ApplicationHistory.java).
- **Results:**
  - `applications`: Compound indexes on `{userId: 1, status: 1}`, `{userId: 1, deadline: 1}`, and `{userId: 1, updatedAt: -1}` verified.
  - `application_history`: Compound index on `{userId: 1, applicationId: 1, changedAt: 1}` verified.
- **Status:** **PASS**.

### Test 3.3: Strict User-Level Data Isolation (REQ-2)
- **Objective:** Verify User B cannot access, view, update, change status of, or delete an application belonging to User A, returning HTTP 404 Not Found.
- **Verification:** Automated isolation test in [ApplicationServiceTest.java](file:///c:/Users/senth/Project/career-tracker-service/src/test/java/com/smarttracker/tracker/ApplicationServiceTest.java) (`testCrossUserDataIsolationThrowsNotFound`).
- **Result:** **PASS**. `findByIdAndUserId` fails to find foreign documents, throwing `ResourceNotFoundException`.

### Test 3.4: Initial Timeline History Auto-Logging (REQ-3 & Decision 1)
- **Objective:** Verify creating an application via `POST /api/applications` automatically records an initial creation milestone (`oldStatus = null`, `newStatus = APPLIED`, `notes = "Application created"`).
- **Verification:** Automated unit test in [ApplicationServiceTest.java](file:///c:/Users/senth/Project/career-tracker-service/src/test/java/com/smarttracker/tracker/ApplicationServiceTest.java) (`testCreateApplicationLogsInitialHistory`).
- **Result:** **PASS**. Initial timeline record is saved in `application_history` on application creation.

### Test 3.5: Immutable Status History Transitions (REQ-3)
- **Objective:** Verify updating an application status (`PATCH /api/applications/{id}/status`) updates the application's current state and appends an immutable new record to `application_history` with transition timestamp.
- **Verification:** Automated unit test in [ApplicationServiceTest.java](file:///c:/Users/senth/Project/career-tracker-service/src/test/java/com/smarttracker/tracker/ApplicationServiceTest.java) (`testUpdateStatusAppendsImmutableHistoryRecord`).
- **Result:** **PASS**. Previous records are untouched; new milestone appended with old and new status.

### Test 3.6: Audit Retention on Deletion with Reason (Decision 2)
- **Objective:** Verify deleting an application (`DELETE /api/applications/{id}`) logs a final audit milestone with the user's deletion reason and snapshot fields (`companyName`, `jobRole`), removes the application document from `applications`, and permanently preserves all history records.
- **Verification:** Automated unit test in [ApplicationServiceTest.java](file:///c:/Users/senth/Project/career-tracker-service/src/test/java/com/smarttracker/tracker/ApplicationServiceTest.java) (`testDeleteApplicationPreservesHistoryWithReason`).
- **Result:** **PASS**. Audit record saved; application document deleted; history preserved.

---

## UAT Summary
All 6 Phase 3 acceptance test criteria have passed. The core career tracking engine meets all security, indexing, history immutability, and data isolation requirements.
