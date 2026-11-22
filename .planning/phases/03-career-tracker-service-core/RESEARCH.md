# Phase 3 Research: CareerTrackerService Core

## Stack & Dependency Research
- **Framework:** Spring Boot 3.3.5 / Java 17
- **Database:** Spring Data MongoDB (`spring-boot-starter-data-mongodb`)
- **Security:** Spring Security 6.3.x stateless JWT validation filter
- **JWT Library:** `io.jsonwebtoken:jjwt-api:0.12.6`

## Critical Technical Patterns & Constraints

### 1. Stateless JWT Filter in CareerTrackerService
- `CareerTrackerService` validates JWT tokens issued by `AuthService` using the shared HMAC-SHA256 secret key (`jwt.secret`).
- It extracts the `userId` claim (Long/Number) and `sub` (email).
- Sets `SecurityContextHolder` with custom authentication principal storing `userId` and `email`.
- Zero database lookup is required to authenticate users — authentication is 100% stateless and fast.

### 2. Strict User Data Isolation Invariant (REQ-2)
- Zero Trust Policy: Any `userId` supplied in the request body, path, or query params must be discarded.
- In every service method, `userId` is obtained solely from `SecurityContext`.
- Repository methods enforce ownership:
  - `findByIdAndUserId(id, currentUserId)`
  - `findByUserId(currentUserId, ...)`
  - `deleteByIdAndUserId(id, currentUserId)`
- Cross-user access returns HTTP 404 Not Found or HTTP 403 Forbidden.

### 3. MongoDB Indexing Strategy (REQ-4)
- Enable Spring Data Mongo auto-index creation: `spring.data.mongodb.auto-index-creation: true`.
- Use `@CompoundIndex` on document classes:
  - `applications`:
    - `{'userId': 1, 'status': 1}`
    - `{'userId': 1, 'deadline': 1}`
    - `{'userId': 1, 'updatedAt': -1}`
  - `application_history`:
    - `{'userId': 1, 'applicationId': 1, 'changedAt': 1}`
    - `{'userId': 1, 'changedAt': -1}`

### 4. Immutable Status History & Audit Retention (REQ-3 & Locked Decisions)
- `application_history` is an append-only collection.
- Initial record logged on creation: `oldStatus = null`, `newStatus = application.getStatus()`, `notes = "Application created"`.
- Subsequent status updates (`PATCH /api/applications/{id}/status`) append a new record with `oldStatus`, `newStatus`, `notes`, `changedAt`.
- On deletion (`DELETE /api/applications/{id}`), a final history entry is logged with the deletion reason, company snapshot, and role snapshot, while the application document is deleted and history is preserved permanently.
