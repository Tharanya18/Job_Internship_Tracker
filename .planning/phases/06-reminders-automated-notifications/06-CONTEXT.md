# Phase 6 Context & Locked Decisions: Reminders & Automated Notifications Module

## 1. Locked Decisions from Phase Discussion

### Decision 1: Notifications UI Experience
- **Choice:** **Interactive Popover Dropdown in Navbar**
- **Rules:**
  - Navbar bell displays a high-contrast badge counter showing unread notifications (`unreadCount`).
  - Clicking the bell opens an interactive popover with:
    - Notification items list sorted by `createdAt` descending.
    - 1-click "Mark as Read" per item.
    - "Mark All as Read" action in the header.
    - Deep-links to related applications (`/applications/{applicationId}`) if associated.
    - "View All" link or clear empty state when zero notifications exist.

### Decision 2: Smart Auto-Reminders + Manual Reminder Management
- **Choice:** **Smart Pre-Deadline Automation + Full Manual Creation**
- **Rules:**
  - **Auto-Reminder:** When an application is created or updated with a non-empty `deadline`, if the deadline is in the future, automatically create a default reminder for 24 hours prior to the deadline (type: `DEADLINE`, title: `Deadline approaching: <companyName> - <jobRole>`).
  - **Manual Reminders:** Students can create custom reminders anytime:
    - From the dedicated `Reminders.tsx` page (with optional application selector).
    - From `ApplicationDetails.tsx` (auto-linked to the current application).
  - Reminders can be toggled as completed (`PATCH /api/reminders/{id}/complete`) or deleted (`DELETE /api/reminders/{id}`).

### Decision 3: Standard Reminder Categories & Semantic Styling
- **Choice:** **Standardized Types (`DEADLINE`, `ASSESSMENT`, `INTERVIEW`, `FOLLOW_UP`, `CUSTOM`)**
- **Rules:**
  - Supported `ReminderType` values:
    - `DEADLINE`: Red/Rose badge — application deadline alert.
    - `ASSESSMENT`: Indigo/Purple badge — online assessment / coding test.
    - `INTERVIEW`: Amber/Yellow badge — technical/HR interview prep.
    - `FOLLOW_UP`: Blue badge — recruiter follow-up or portal check.
    - `CUSTOM`: Slate badge — student's custom personal note.
  - `Reminders.tsx` provides filter tabs: `All`, `Upcoming`, `Completed`, and category filters.

---

## 2. Invariants & Architecture Constraints

- **[REQ-5] Timezone Awareness:**
  - All reminder dates are transmitted and stored in MongoDB as UTC `Instant`.
  - Frontend captures browser local date/time and converts to ISO-8601 UTC string (`Instant.parse`).
  - Frontend renders timestamps formatted into user's local timezone using `formatDateTime` and `formatDate`.
- **[REQ-6] Duplicate Notification Prevention via Atomic findAndModify:**
  - Spring Scheduler `@Scheduled(cron = "0 * * * * ?")` (or configurable fixedDelay) runs periodically.
  - Queries reminders where: `completed == false`, `notified == false`, and `reminderDate <= Instant.now()`.
  - Executes atomic update:
    ```java
    Query query = Query.query(Criteria.where("_id").is(reminder.getId()).and("notified").is(false));
    Update update = new Update().set("notified", true);
    Reminder updated = mongoTemplate.findAndModify(query, update, Reminder.class);
    if (updated != null) {
        // Safe to insert notification document
        notificationRepository.save(...);
    }
    ```
  - This guarantees that concurrent scheduler threads or retries will NEVER create duplicate notification documents for a single reminder.
- **Data Isolation ([REQ-2]):**
  - All reminders and notifications belong to authenticated `userId`.
  - Scoped repository queries enforce `findByIdAndUserId`, `findByUserId`, etc.
