# Phase 2 Context & Locked Decisions: AuthService Development

## 1. Locked Decisions from Phase Discussion

### Decision 1: Password Complexity & Validation Policy
- **Choice:** **Strict Security**
- **Rules:**
  - Minimum length: 8 characters
  - At least 1 uppercase letter (`[A-Z]`)
  - At least 1 digit (`[0-9]`)
  - At least 1 special character (`[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]`)
- **Enforcement:** Jakarta Validation `@Pattern` / custom validator on `RegisterRequest.password`. Returns clear HTTP 400 Bad Request error if validation fails.

### Decision 2: Database Initialization & Seeding Policy
- **Choice:** **No auto-seeding; start with an empty database**
- **Rules:**
  - `auth-service` will not automatically create dummy student accounts on startup.
  - The database starts completely empty; all users must register through `POST /api/auth/register`.
  - Realistic demo accounts for judging will be populated separately via the Phase 8 seeder script.

### Decision 3: Auth Endpoint Response Payload
- **Choice:** **Full AuthResponse Envelope**
- **Structure:**
  ```json
  {
    "token": "eyJhbGciOiJIUzI1NiJ9...",
    "type": "Bearer",
    "expiresIn": 86400000,
    "user": {
      "id": 1,
      "name": "Alex Student",
      "email": "alex@university.edu",
      "createdAt": "2026-11-21T15:35:00Z"
    }
  }
  ```
- **Rationale:** Returns token, expiration, and user profile on both `POST /api/auth/register` and `POST /api/auth/login`. This eliminates an extra round-trip network call to `/api/auth/me` on every successful login or registration.

---

## 2. Invariants & Security Architecture
- **Stateless JWT:** HMAC-SHA256 with 256-bit+ secret key configured via `JWT_SECRET`.
- **User ID Claim:** JWT token must include `"userId"` claim mapped to `user.getId()`.
- **BCrypt Strength:** Password hashing with `BCryptPasswordEncoder(10)`.
- **Duplicate Email Prevention:** Enforce unique constraint in MySQL `users` table and check `existsByEmail` in service, returning HTTP 409 Conflict.
- **Protected Endpoint:** `GET /api/auth/me` verifies Bearer token from `Authorization` header and returns current user profile (`UserResponse`).
- **Global Error Handling:** Consistent `ErrorResponse` schema for 400 (validation), 401 (auth failure / bad token), 409 (duplicate email), and 500 (internal error).
