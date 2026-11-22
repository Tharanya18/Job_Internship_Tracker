# Phase 5 Context & Locked Decisions: Dashboard & Analytics Module

## 1. Locked Decisions from Phase Discussion

### Decision 1: Conversion Funnel Calculation (True Milestone-Based Progression)
- **Choice:** **Milestone-Based Historical Progression**
- **Rules:**
  - The conversion funnel measures the progression pipeline:
    - **Applied** $\rightarrow$ **Online Assessment** $\rightarrow$ **Interview** $\rightarrow$ **Offer**
  - Rather than checking only the current application status, the backend inspects distinct applications that have reached each respective stage (using `ApplicationHistory` entries or tracking stage progression) or distinct applications in current/past milestone states.
  - Ensures applications currently in terminal or advanced states (e.g. `OFFER`, `REJECTED`, `WITHDRAWN`) still correctly count toward earlier stages they successfully completed.
  - Returns raw counts and percentage step-down conversion rates:
    - Assessment Rate = (OA Count / Applied Count) * 100
    - Interview Rate = (Interview Count / OA Count) * 100
    - Offer Rate = (Offer Count / Interview Count) * 100
    - Overall Conversion = (Offer Count / Applied Count) * 100

### Decision 2: Approaching Deadlines Widget Filtering & Alerting
- **Choice:** **Next 7 Days + Overdue Highlighting**
- **Rules:**
  - Filter applications for the authenticated user where `deadline` is present and status is not terminal (`OFFER`, `REJECTED`, `WITHDRAWN`).
  - Active range: Due within the next 7 days or already overdue (`deadline < now`).
  - Overdue applications highlighted with high-contrast amber/red alert pill and "Overdue by X days".
  - Applications due in $\le 48$ hours highlighted with urgent/yellow warning ("Due in 1 day", "Due today").
  - Includes a direct 1-click shortcut to view the application in the full applications page or update its status.

### Decision 3: Monthly Application Trend Visual Scope
- **Choice:** **Rolling 6 Months with Zero-Fill**
- **Rules:**
  - The monthly volume chart (`GET /api/analytics/monthly`) groups by year-month (`appliedDate` or `createdAt`).
  - Backend or frontend returns a continuous sequence of the trailing 6 calendar months (e.g., Jun 2026 through Nov 2026), backfilling count: 0 for months without any submissions.
  - Displayed via Recharts Bar or Area chart with smooth curves, responsive container, and custom tooltips showing application count.

---

## 2. Invariants & Architecture Constraints

- **[REQ-2] Zero-Trust Aggregations:**
  - All MongoDB aggregation queries in `AnalyticsService` MUST start with `{ $match: { userId: currentUserId } }`.
  - Application counts and charts never leak data across users.
- **[REQ-5] Client-Side Timezone Awareness:**
  - All deadline comparisons and date renderings on the Dashboard use the client's local timezone (`Intl.DateTimeFormat`).
- **Endpoint Contracts:**
  - `GET /api/analytics/overview`: `{ totalApplications: number, inProgress: number, interviews: number, offers: number }`
  - `GET /api/analytics/status`: `Array<{ status: string, count: number }>`
  - `GET /api/analytics/monthly`: `Array<{ month: string, year: number, count: number }>`
  - `GET /api/analytics/conversion`: `{ applied: number, assessment: number, interview: number, offer: number, assessmentRate: number, interviewRate: number, offerRate: number, overallRate: number }`
- **Frontend Pages:**
  - `Dashboard.tsx`: Metric KPI cards, Approaching Deadlines widget, Recent Applications table, Quick Add trigger.
  - `Analytics.tsx`: Status distribution Donut/Pie chart, Monthly volume Bar/Area chart, Conversion funnel KPI cards.
  - Update `App.tsx` navigation routes to render real components instead of `ComingSoonPage`.
