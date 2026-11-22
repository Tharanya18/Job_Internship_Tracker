# Phase 4 Research: Frontend Core & End-to-End Integration

## Stack & Dependency Research
- **Framework:** React 18.3.1, TypeScript 5.6.x, Vite 5.4.x
- **Styling:** Tailwind CSS 3.4.x
- **Icons:** `lucide-react`
- **Routing:** `react-router-dom` v6
- **HTTP Client:** `axios` (v1.7.x)

## Critical Technical Patterns & Constraints

### 1. Dual Axios Client Architecture
- Port 8081: AuthService (`VITE_AUTH_API_URL`, default `http://localhost:8081`)
- Port 8082: CareerTrackerService (`VITE_TRACKER_API_URL`, default `http://localhost:8082`)
- Request Interceptor: Both clients check `localStorage.getItem('auth_token')` and attach `Authorization: Bearer <token>`.
- Response Interceptor: Listens for `401 Unauthorized` responses and emits an event or directly calls `logout()` to reset session and redirect to `/login`.

### 2. Timezone-Aware Date Formatting (REQ-5)
- All dates from MongoDB are ISO-8601 UTC strings (`Instant` or `LocalDate`).
- Utility function `formatDate(isoString)` and `formatDateTime(isoString)`:
  - Uses `Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })` to render in the user's native browser timezone.
  - Relative time helper (e.g. "Today", "Yesterday", "In 3 days").

### 3. Hybrid View & State Synchronization
- State in `Applications.tsx`:
  - `applications`: Array of `Application`
  - `viewMode`: `'table' | 'kanban'`
  - `filters`: `{ search: '', status: '', jobType: '' }`
- Kanban view groups applications by `ApplicationStatus`:
  - `SAVED`, `APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`
- Single source of truth: Status changes instantly update local state without needing a full-page reload.

### 4. Status History Timeline UX
- Each application history milestone displays:
  - Timestamp in local time
  - Old status $\rightarrow$ New status badge transition
  - Transition notes and audit reason
