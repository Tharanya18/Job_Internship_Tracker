# Phase 7 Context & Locked Decisions: AI Integration (Gemini API P1)

## 1. Locked Decisions from Phase Discussion

### Decision 1: Smart Heuristic Fallback + Graceful Degradation ([REQ-9])
- **Choice:** **Intelligent Heuristic Fallback + Status Banner**
- **Rules:**
  - If `GEMINI_API_KEY` is empty, unconfigured, or returns an error (429 Rate Limit, timeout, invalid JSON), the backend NEVER returns HTTP 500.
  - Instead, the backend activates a smart regex/heuristic extractor that parses company name, role, deadlines, and detected skills from the pasted text.
  - Returns a clean response envelope:
    ```json
    {
      "success": true,
      "fallback": true,
      "message": "Extracted via offline fallback parser. Please verify details.",
      "data": { ... }
    }
    ```
  - Frontend displays an amber badge ("Generated using offline fallback") and leaves all fields 100% editable. This ensures the demo is 100% resilient and presentation-proof even with zero network or missing keys.

### Decision 2: Dual AI Feature Suite
- **Choice:** **(1) AI Smart Fill + (2) AI Recruiter Follow-Up Generator**
- **Rules:**
  - **Feature 1 (Job Description Parsing):**
    - `POST /api/ai/parse-job`: Accepts `{ text: string }`.
    - Outputs structured schema ([REQ-8]):
      `companyName`, `jobRole`, `jobType`, `location`, `skills`, `deadline`, `notesSummary`.
    - Integrated as an "AI Smart Fill" tab in `QuickAddModal.tsx`.
  - **Feature 2 (Recruiter Follow-Up Email Generator):**
    - `POST /api/ai/generate-followup`: Accepts `{ applicationId: string, tone?: 'FORMAL' | 'CASUAL' | 'ENTHUSIASTIC', contextNotes?: string }`.
    - Uses application context (`companyName`, `jobRole`, current status, student name) to generate tailored follow-up or cold outreach subject line & email body.
    - Integrated as an "AI Email Drafter" modal/section in `ApplicationDetails.tsx` with 1-click "Copy to Clipboard" and "Open in Mail Client".

### Decision 3: Gemini Model & Security Configuration ([REQ-7])
- **Choice:** **`gemini-1.5-flash` with Server-Side Environment Protection**
- **Rules:**
  - Configurable in `application.yml`:
    ```yaml
    gemini:
      api-key: ${GEMINI_API_KEY:}
      model: ${GEMINI_MODEL:gemini-1.5-flash}
      api-url: https://generativelanguage.googleapis.com/v1beta/models
    ```
  - Server-side REST client (`RestClient` or `WebClient`).
  - Strict zero-exposure policy: The API key is NEVER sent to the frontend, never exposed in client bundles, and never printed in server logs.

---

## 2. Invariants & Architecture Constraints

- **[REQ-7] Zero-Trust API Key Storage:**
  - Gemini key remains strictly inside `career-tracker-service` environment.
- **[REQ-8] Structured Output Schema:**
  - Enforced via system prompt + Gemini `response_mime_type: "application/json"`.
  - Jackson deserialization with validation into `JobParseResponseDto`.
- **[REQ-9] Non-blocking UI Fallback:**
  - Students are never blocked from adding or editing applications if the AI service encounters an issue.
