---
phase: 04-frontend-core-integration
plan: 01
title: Frontend Core & End-to-End Integration
wave: 1
dependencies:
  - 02-auth-service-development
  - 03-career-tracker-service-core
context: 04-CONTEXT.md
autonomous: true
files_to_modify:
  - frontend/src/types/index.ts
  - frontend/src/utils/dateUtils.ts
  - frontend/src/services/api.ts
  - frontend/src/services/authService.ts
  - frontend/src/services/trackerService.ts
  - frontend/src/context/AuthContext.tsx
  - frontend/src/components/common/ProtectedRoute.tsx
  - frontend/src/components/common/Navbar.tsx
  - frontend/src/components/common/Layout.tsx
  - frontend/src/components/applications/StatusBadge.tsx
  - frontend/src/components/applications/QuickAddModal.tsx
  - frontend/src/components/applications/StatusTransitionModal.tsx
  - frontend/src/components/applications/DeleteConfirmModal.tsx
  - frontend/src/pages/Login.tsx
  - frontend/src/pages/Register.tsx
  - frontend/src/pages/Applications.tsx
  - frontend/src/pages/ApplicationDetails.tsx
  - frontend/src/App.tsx
---

# Plan 01: Frontend Core & End-to-End Integration

## Objective
Implement complete end-to-end frontend integration connecting the React + TypeScript client to `auth-service` (Port 8081) and `career-tracker-service` (Port 8082). Delivers login/registration authentication flow, dual Axios interceptors, protected routing, hybrid table/kanban view, 1-click & modal status transitions, deletion reason modal, and history timeline.

## Execution Tasks

<task id="4.1">
<title>Types, Date Utilities & Dual API Clients (REQ-5)</title>
<description>
1. Update `types/index.ts`:
   - Enums: `ApplicationStatus`, `JobType`.
   - Interfaces: `User`, `AuthResponse`, `RegisterRequest`, `LoginRequest`, `Application`, `ApplicationHistory`, `CreateApplicationRequest`, `UpdateApplicationRequest`, `UpdateStatusRequest`, `DeleteApplicationRequest`.
2. Create `utils/dateUtils.ts`:
   - `formatDate(dateString)`: Formats ISO date to local browser date string.
   - `formatDateTime(isoString)`: Formats timestamp to localized date and time.
   - `isOverdue(dateString)`: Compares deadline with current local date.
3. Create `services/api.ts`:
   - `authClient`: Base URL `VITE_AUTH_API_URL` (default `http://localhost:8081`).
   - `trackerClient`: Base URL `VITE_TRACKER_API_URL` (default `http://localhost:8082`).
   - Request interceptors: Injects `Authorization: Bearer <token>` from `localStorage`.
   - Response interceptors: On HTTP 401, clears `auth_token` and triggers session logout.
4. Create `services/authService.ts` and `services/trackerService.ts` wrapping all REST endpoints.
</description>
</task>

<task id="4.2">
<title>Auth Context, Route Guards & Application Shell</title>
<description>
1. Create `context/AuthContext.tsx`:
   - Manages state: `user`, `token`, `isAuthenticated`, `isLoading`.
   - Functions: `login`, `register`, `logout`.
   - On initial mount, reads token from `localStorage` and loads user profile.
2. Create `components/common/ProtectedRoute.tsx`:
   - Guards authenticated routes, redirecting unauthenticated users to `/login`.
3. Create `components/common/Navbar.tsx` & `components/common/Layout.tsx`:
   - Top navigation with active link indicators for Dashboard, Applications, Reminders, and Analytics.
   - Displays user name, avatar initial, and logout button.
</description>
</task>

<task id="4.3">
<title>Authentication Pages (Login & Register)</title>
<description>
1. Create `pages/Login.tsx`:
   - Clean, accessible form with email and password fields.
   - Error banner for invalid credentials.
   - Redirect to `/applications` upon successful authentication.
2. Create `pages/Register.tsx`:
   - Full registration form (name, email, password).
   - Password requirement checklist UI (minimum 8 chars, 1 uppercase, 1 digit, 1 special char).
   - Direct login redirect upon successful registration.
</description>
</task>

<task id="4.4">
<title>Hybrid Applications Page (Table + Kanban View) & Modals</title>
<description>
1. Create `components/applications/StatusBadge.tsx`:
   - Consistent semantic color styling for all 7 statuses (`SAVED`, `APPLIED`, `ONLINE_ASSESSMENT`, `INTERVIEW`, `OFFER`, `REJECTED`, `WITHDRAWN`).
   - Supports direct dropdown selection for 1-click status updates.
2. Create `components/applications/QuickAddModal.tsx`:
   - Modal for creating a new application.
   - Required fields: Company Name, Job Role, Status.
   - Optional fields: Job Type, Location, Applied Date, Deadline, Notes.
3. Create `components/applications/StatusTransitionModal.tsx`:
   - Dedicated modal for adding transition notes and email/portal reference tags.
4. Create `components/applications/DeleteConfirmModal.tsx`:
   - Prompts for deletion reason with predefined options ("Received another job offer", "Application rejected", "No longer interested", "Applied by mistake", "Other").
5. Create `pages/Applications.tsx`:
   - Search bar (filtering company and role) and status/type filter dropdowns.
   - View mode toggle (Table View vs. Kanban Board View).
   - Table View: Row listing with status pill, dates, links, and action buttons.
   - Kanban View: Stage columns displaying application cards.
</description>
</task>

<task id="4.5">
<title>Application Details & Status History Timeline</title>
<description>
1. Create `pages/ApplicationDetails.tsx`:
   - Displays full application details (Company, Role, Type, Location, URL, Applied Date, Deadline, Notes).
   - Action buttons: "Edit Application", "Update Status", "Delete Application".
   - Status History Timeline section: Renders chronological list of all transitions (`oldStatus -> newStatus`), timestamps in local timezone, and transition notes/reasons.
2. Wire all routes in `App.tsx`:
   - Public: `/login`, `/register`.
   - Protected: `/`, `/applications`, `/applications/:id`, `/reminders`, `/analytics`.
</description>
</task>

<task id="4.6">
<title>Build & TypeScript Compilation Verification</title>
<description>
- Run `npm run build` in `/frontend`.
- Verify zero TypeScript compiler errors (`tsc -b`) and successful Vite bundling.
</description>
</task>

## Verification
- `npm run build` succeeds cleanly in the `frontend` directory.
- End-to-end auth flow works: registration and login set JWT token and user profile.
- Unauthenticated requests to protected routes redirect to `/login`.
- Applications page renders both Table and Kanban views.
- Status changes append immutable history records and reflect immediately in the timeline.
- Deletion prompts for reason and removes application.
