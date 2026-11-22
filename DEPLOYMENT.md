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

## 7. Verification & Smoke Testing Checklist

1. [ ] **User Registration:** Navigate to `/register`, create an account, verify instant redirect to `/dashboard`.
2. [ ] **JWT Issuance:** Check `localStorage` contains `auth_token` and `auth_user`.
3. [ ] **Data Scoping ([REQ-2]):** Add application via Quick Add, verify it appears in Applications table.
4. [ ] **Status History ([REQ-3]):** Update status from `APPLIED` to `INTERVIEW`, verify entry in Application Details timeline.
5. [ ] **Timezone Reminders ([REQ-5]):** Schedule reminder, verify browser local time rendering.
6. [ ] **AI Smart Fill ([REQ-7, REQ-8]):** Paste job description, confirm field extraction (or amber heuristic fallback banner [REQ-9]).
7. [ ] **Security Fences:** Attempt request with tampered JWT to verify HTTP 401 Unauthorized response.
