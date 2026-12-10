# Production Deployment Guide: Smart Career Application Tracker

This guide provides end-to-end instructions for deploying the **Smart Career Application Tracker** to production environments conforming to **[REQ-12]**.

---

## 1. Architecture Overview

```text
                                  +-----------------------+
                                  |     Vercel / CDN      |
                                  | React 18 + Vite SPA   |
                                  +-----------+-----------+
                                              |
                   +--------------------------+--------------------------+
                   | (Port 8081 / HTTPS)                                 | (Port 8082 / HTTPS)
                   v                                                     v
        +---------------------+                               +---------------------+
        |     AuthService     |                               | CareerTrackerService|
        | Spring Boot (Render)|                               | Spring Boot (Render)|
        +----------+----------+                               +----------+----------+
                   |                                                     |
                   v                                                     v
        +---------------------+                               +---------------------+
        |    Railway MySQL    |                               |    MongoDB Atlas    |
        |  Users & Auth Data  |                               | Applications & Rem. |
        +---------------------+                               +---------------------+
```

---

## 2. Prerequisites & Cloud Accounts

- **GitHub Repository** containing the codebase.
- **Vercel** account (for Frontend deployment).
- **Render** or **Railway** account (for Spring Boot microservices).
- **MongoDB Atlas** account (free M0 cluster for document storage).
- **Railway / Aiven / PlanetScale** MySQL database (or Render PostgreSQL/MySQL add-on).

---

## 3. Database Setup

### A. MongoDB Atlas (CareerTrackerService)
1. Log in to [MongoDB Atlas](https://cloud.mongodb.com/).
2. Create a new Shared Cluster (**M0 Free Tier**):
   - Provider: AWS / Google Cloud (nearest region).
   - Cluster Name: `career-tracker-cluster`.
3. **Database Access:**
   - Create a database user (e.g. `career_user`).
   - Generate a strong password and save it securely.
   - User Privileges: `Read and write to any database`.
4. **Network Access:**
   - Add IP Access List entry: `0.0.0.0/0` (Allow Access from Anywhere) to permit connections from Render/Railway dynamic IPs.
5. **Connection String:**
   - Click **Connect** $\rightarrow$ **Drivers** (Java).
   - Copy connection URI:
     ```text
     mongodb+srv://career_user:<password>@career-tracker-cluster.xxxx.mongodb.net/career_tracker_db?retryWrites=true&w=majority
     ```
   - Ensure the database name is set to `career_tracker_db`.

### B. MySQL Database (AuthService)
1. On [Railway](https://railway.app/):
   - Click **New Project** $\rightarrow$ **Provision MySQL**.
   - Under the MySQL service **Variables**, retrieve:
     - `MYSQLHOST`, `MYSQLPORT`, `MYSQLDATABASE`, `MYSQLUSER`, `MYSQLPASSWORD`.
   - JDBC URL format:
     ```text
     jdbc:mysql://${MYSQLHOST}:${MYSQLPORT}/${MYSQLDATABASE}?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC
     ```

---

## 4. Backend Deployment (Render / Railway)

### A. AuthService Deployment
1. On Render/Railway, create a new **Web Service** from your GitHub repository.
2. Settings:
   - **Root Directory:** `auth-service`
   - **Runtime:** `Docker` (or Java 17 Maven build: `mvn clean package -DskipTests`, run command `java -jar target/*.jar`)
   - **Exposed Port:** `8081`
3. **Environment Variables:**
   | Variable | Value | Description |
   | :--- | :--- | :--- |
   | `PORT` | `8081` | Server port |
   | `SPRING_DATASOURCE_URL` | `jdbc:mysql://<host>:<port>/<db>?...` | Railway MySQL JDBC URL |
   | `SPRING_DATASOURCE_USERNAME` | `<mysql-user>` | Database username |
   | `SPRING_DATASOURCE_PASSWORD` | `<mysql-password>` | Database password |
   | `JWT_SECRET` | *[64-character hex string]* | Minimum 256-bit cryptographically secure key |
   | `JWT_EXPIRATION_MS` | `86400000` | 24 Hours in milliseconds |
4. Note your deployed service URL: `https://auth-service-xxxx.onrender.com`.

### B. CareerTrackerService Deployment
1. Create a second **Web Service** from the same GitHub repository.
2. Settings:
   - **Root Directory:** `career-tracker-service`
   - **Runtime:** `Docker`
   - **Exposed Port:** `8082`
3. **Environment Variables:**
   | Variable | Value | Description |
   | :--- | :--- | :--- |
   | `PORT` | `8082` | Server port |
   | `SPRING_DATA_MONGODB_URI` | `mongodb+srv://...` | MongoDB Atlas connection string |
   | `JWT_SECRET` | *[Same secret as AuthService]* | Must exactly match AuthService key |
   | `GEMINI_API_KEY` | `AIzaSy...` | Google Gemini API Key (optional; fallback active) |
4. Note your deployed service URL: `https://tracker-service-xxxx.onrender.com`.

### C. Production CORS Configuration
Ensure both backend services accept requests from your production frontend domain:
- In `auth-service/src/main/java/com/smarttracker/auth/config/SecurityConfig.java` and `career-tracker-service/src/main/java/com/smarttracker/tracker/config/SecurityConfig.java`:
  - Add production Vercel URL to `allowedOrigins`:
    ```java
    configuration.setAllowedOrigins(Arrays.asList(
        "http://localhost:5173",
        "http://localhost:3000",
        "https://your-smart-tracker.vercel.app"
    ));
    ```

---

## 5. Frontend Deployment (Vercel)

1. Log in to [Vercel](https://vercel.com/) and click **Add New Project**.
2. Import your GitHub repository.
3. Configure Project Settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. **Environment Variables:**
   | Variable | Value |
   | :--- | :--- |
   | `VITE_AUTH_API_URL` | `https://auth-service-xxxx.onrender.com` |
   | `VITE_TRACKER_API_URL` | `https://tracker-service-xxxx.onrender.com` |
5. Click **Deploy**. Vercel will output a live URL: `https://your-smart-tracker.vercel.app`.

---

## 6. One-Command Local Deployment (Docker Compose)

For local evaluation, judging, or offline testing without cloud accounts:

```bash
# 1. Clone repository
git clone https://github.com/your-username/smart-career-tracker.git
cd smart-career-tracker

# 2. (Optional) Provide Gemini API key in .env or run completely offline
echo "GEMINI_API_KEY=your_key_here" > .env

# 3. Launch full stack
docker compose up --build
```

**Running Services:**
- Frontend: `http://localhost:5173`
- AuthService: `http://localhost:8081`
- CareerTrackerService: `http://localhost:8082`
- MySQL: `localhost:3306`
- MongoDB: `localhost:27017`

---

## 7. Gmail Integration & Google OAuth Production Readiness

The Gmail Sync feature uses the Google OAuth 2.0 Authorization Code flow with a single read-only Gmail scope:
- Scope requested: `https://www.googleapis.com/auth/gmail.readonly` (minimum read-only access required for `messages.list`, `messages.get`, `history.list`, and `users.getProfile`).
- Zero Gmail write, send, modify, or delete scopes are requested.

### 7.1 Separating Development vs Production OAuth Clients

Always create **two separate Google Cloud OAuth 2.0 Web Application clients** (or separate GCP projects for staging/dev vs production):

| Setting | Local Development | Production |
| --- | --- | --- |
| Authorized JavaScript Origins | `http://localhost:5173` | `https://app.your-domain.com` |
| Authorized Redirect URI (`GOOGLE_OAUTH_REDIRECT_URI`) | `http://localhost:8082/api/gmail/oauth/callback` | `https://api.your-domain.com/api/gmail/oauth/callback` |
| `APP_FRONTEND_URL` | `http://localhost:5173` | `https://app.your-domain.com` |
| `CORS_ALLOWED_ORIGINS` | `*` (or `http://localhost:5173`) | `https://app.your-domain.com` |
| Consent Screen Publishing Status | Testing (up to 100 explicit test users) | In Production (Verified by Google) |

> **Critical:** `GOOGLE_OAUTH_REDIRECT_URI` configured on `CareerTrackerService` must match the Authorized Redirect URI in Google Cloud Console character-for-character (including HTTPS scheme and `/api/gmail/oauth/callback` path).

### 7.2 OAuth Consent Screen & Google Restricted-Scope Verification

Because `https://www.googleapis.com/auth/gmail.readonly` is classified by Google as a **Restricted Scope**:

1. **Consent Screen Setup:** Configure **User Type: External**, app name (`Smart Career Tracker`), verified custom domain, support email, developer contact email, homepage URL, Privacy Policy URL, and Terms of Service URL on the same verified domain.
2. **Scope Justification:** Add `.../auth/gmail.readonly` in Google Auth Platform / OAuth Consent Screen and provide clear written justification explaining read-only detection of job application updates and how users review/approve detections and disconnect at any time.
3. **Demo Video:** Record an unlisted YouTube walkthrough demonstrating the full OAuth consent prompt (visible client ID / scope), Gmail Sync dashboard, manual/automatic detection, and Disconnect revocation.
4. **Testing vs Production Refresh Token Lifetime:** While the consent screen remains in **Testing** mode, Google expires issued refresh tokens after **7 days**. Users whose tokens expire see `REAUTH_REQUIRED` in the Gmail Sync page and can cleanly re-authorize via **Reconnect Gmail** without losing existing applications or previously detected/approved messages. Moving to **In Production** removes the 7-day Testing expiration cap.
5. **Restricted Scope Verification & CASA Security Assessment:** Before publishing **In Production** for general public users, Google Trust & Safety requires official OAuth App Verification **and** an annual **CASA (Cloud Application Security Assessment)** Tier 2/3 verification because `gmail.readonly` accesses Google user mailbox data. Never attempt to circumvent or bypass Google's verification process; use **Testing** mode with approved test accounts until Google verification completes.

---

## 8. Environment Separation & Security Hardening (Dev vs Production)

Production templates are provided in [`.env.prod.example`](.env.prod.example) and [`frontend/.env.prod.example`](frontend/.env.prod.example). Never commit `.env` or `.env.prod`.

### Mandatory Production Variables

1. **Spring Production Profile (`SPRING_PROFILES_ACTIVE=prod`):**
   - Activates `career-tracker-service/src/main/resources/application-prod.yml`.
   - Raises package logging from `DEBUG` to `INFO` (never logs OAuth tokens or email bodies).
   - Disables HTTP error stacktraces/messages (`server.error.include-stacktrace: never`).
   - Sets `gmail.crypto.require-dedicated-key: true` so startup fails fast if `GMAIL_TOKEN_ENCRYPTION_KEY` is missing.
2. **Dedicated Token Encryption Key (`GMAIL_TOKEN_ENCRYPTION_KEY`):**
   - Generate a 256-bit Base64 key: `openssl rand -base64 32`.
   - In dev/test, missing `GMAIL_TOKEN_ENCRYPTION_KEY` derives a key from `JWT_SECRET`; in production (`prod` profile), a dedicated 32-byte key is mandatory and should be injected via your cloud Secrets Manager (AWS Secrets Manager, GCP Secret Manager, Render Env Groups, or Vault).
3. **Strong Shared `JWT_SECRET`:**
   - Replace the default dev secret with a cryptographically random 32+ character secret shared identically between `AuthService` and `CareerTrackerService`.
4. **Restrictive CORS (`CORS_ALLOWED_ORIGINS`):**
   - Set `CORS_ALLOWED_ORIGINS=https://app.your-domain.com` (comma-separated if multiple trusted frontend origins exist). Do not leave `*` in production.
5. **Nginx SPA Routing (`frontend/nginx.conf`):**
   - Already includes `try_files $uri $uri/ /index.html;` so direct navigation and OAuth callback redirects to `/gmail?gmail=...` work cleanly without HTTP 404.

---

## 9. Operational Health, Sync Reliability & Backup/Recovery

### 9.1 Health Checks & Sync Monitoring

- **Health Endpoint:** `GET /actuator/health` (exposed publicly on `CareerTrackerService`, returning `{"status":"UP"}` in prod with `show-details: when_authorized`, and component details including `mongo` and `gmailIntegration` when authorized or in dev).
- **`gmailIntegration` Health Details:** Reports `oauthConfigured`, `connectedAccounts`, and `reauthRequiredAccounts` counts without exposing secrets or user emails.
- **Sync Reliability Built-In:**
  - `GmailSyncScheduler` prevents overlapping scheduled runs across intervals using an atomic run guard.
  - `GmailSyncService` serializes per-user sync locks so scheduled and manual `Sync Now` calls cannot race for the same user.
  - `GmailApiClient` performs bounded exponential backoff (`Retry-After` honored up to 5s) on transient HTTP `429`, rate-limit `403`, `5xx`, and transient network errors, while failing fast without retrying `401`, permission-revoked `403`, or `404` (`historyId` expiry triggers automatic fallback to recent query sync).
  - Mid-sync failures never advance `lastHistoryId` or overwrite `lastSyncedAt`.
  - Transient errors preserve connection state unless `401` / `invalid_grant` occurs, which transitions the user cleanly to `REAUTH_REQUIRED`.

### 9.2 Backup & Recovery Strategy

Perform coordinated daily automated backups across both datastores:

1. **MySQL (`AuthService` user accounts & credentials):**
   ```bash
   mysqldump --single-transaction --routines --triggers -h $MYSQL_HOST -u $MYSQL_USER -p career_tracker_auth > backup_auth_$(date +%F).sql
   ```
2. **MongoDB (`CareerTrackerService` applications, history, reminders, notifications, Gmail state):**
   Include `applications`, `application_history`, `reminders`, `notifications`, `gmail_connections`, and `detected_emails`:
   ```bash
   mongodump --uri="$SPRING_DATA_MONGODB_URI" --archive=backup_tracker_$(date +%F).gz --gzip
   ```
3. **Key Preservation Warning:** Backed-up `gmail_connections` documents store AES-256-GCM encrypted `encryptedAccessToken` and `encryptedRefreshToken` ciphertexts. Store `GMAIL_TOKEN_ENCRYPTION_KEY` in a separate, versioned Secrets Manager so backups remain decryptable after disaster recovery. If the key is intentionally rotated or lost, users simply reconnect Gmail cleanly via `/gmail`.

---

## 10. Verification & Smoke Testing Checklist

1. [ ] **User Registration:** Navigate to `/register`, create an account, verify instant redirect to `/dashboard`.
2. [ ] **JWT Issuance:** Check `localStorage` contains `auth_token` and `auth_user`.
3. [ ] **Data Scoping ([REQ-2]):** Add application via Quick Add, verify it appears in Applications table.
4. [ ] **Status History ([REQ-3]):** Update status from `APPLIED` to `INTERVIEW`, verify entry in Application Details timeline.
5. [ ] **Timezone Reminders ([REQ-5]):** Schedule reminder, verify browser local time rendering.
6. [ ] **AI Smart Fill ([REQ-7, REQ-8]):** Paste job description, confirm field extraction (or amber heuristic fallback banner [REQ-9]).
7. [ ] **Security Fences:** Attempt request with tampered JWT to verify HTTP 401 Unauthorized response.
8. [ ] **Health Check:** Verify `GET /actuator/health` returns HTTP 200 `{"status":"UP"}`.
9. [ ] **Gmail OAuth Round-Trip (with valid Google OAuth credentials):** Connect Gmail on `/gmail`, verify state validation, encrypted persistence in `gmail_connections`, and successful initial `Sync Now`.
10. [ ] **Approval & Disconnect:** Approve a detected email into a new or existing application (verify `Related Gmail Messages` timeline), then click **Disconnect Gmail** and confirm token deletion and `DISCONNECTED` status.
