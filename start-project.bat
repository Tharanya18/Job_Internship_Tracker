@echo off
setlocal EnableExtensions EnableDelayedExpansion
title Smart Career Application Tracker - Launcher

set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"
if not exist "%PROJECT_DIR%\auth-service\pom.xml" (
    if exist "C:\Users\senth\Project\auth-service\pom.xml" (
        set "PROJECT_DIR=C:\Users\senth\Project"
    ) else (
        echo [ERROR] Could not locate the project folder containing auth-service, career-tracker-service, and frontend.
        echo         Please run this file from C:\Users\senth\Project or create a Desktop shortcut to it.
        pause
        exit /b 1
    )
)
cd /d "%PROJECT_DIR%"

echo ============================================================================
echo   Smart Career Application Tracker - Startup Launcher
echo ============================================================================
echo.

:: 1. Load .env variables if .env exists
if exist ".env" (
    echo [INFO] Loading environment variables from .env...
    for /f "usebackq eol=# tokens=1,* delims==" %%A in (".env") do (
        if not "%%A"=="" set "%%A=%%B"
    )
)

:: 2. Verify prerequisites
where java >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Java 17+ was not found in PATH. Please install Java 17+ and try again.
    pause
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js was not found in PATH. Please install Node.js 18+ and try again.
    pause
    exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm was not found in PATH. Please install Node.js / npm and try again.
    pause
    exit /b 1
)

:: 3. Check MongoDB (Port 27017)
echo [1/6] Checking MongoDB on localhost:27017...
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 27017); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
    echo [WARN] MongoDB is not responding on port 27017. Attempting to start MongoDB service...
    net start MongoDB >nul 2>&1
    ping -n 3 127.0.0.1 >nul
    powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 27017); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
    if errorlevel 1 (
        echo [WARN] Could not start MongoDB automatically. Make sure MongoDB is running on port 27017!
    ) else (
        echo [OK]   MongoDB service started.
    )
) else (
    echo [OK]   MongoDB is running.
)

:: 4. Ensure backend JARs exist (build with Maven if missing)
set "AUTH_JAR=auth-service\target\auth-service-0.0.1-SNAPSHOT.jar"
set "TRACKER_JAR=career-tracker-service\target\career-tracker-service-0.0.1-SNAPSHOT.jar"

if not exist "%AUTH_JAR%" (
    echo [INFO] AuthService JAR not found. Building with Maven...
    pushd auth-service
    call mvn clean package -DskipTests
    if errorlevel 1 (
        popd
        echo [ERROR] Failed to build auth-service.
        pause
        exit /b 1
    )
    popd
)

if not exist "%TRACKER_JAR%" (
    echo [INFO] CareerTrackerService JAR not found. Building with Maven...
    pushd career-tracker-service
    call mvn clean package -DskipTests
    if errorlevel 1 (
        popd
        echo [ERROR] Failed to build career-tracker-service.
        pause
        exit /b 1
    )
    popd
)

:: 5. Ensure frontend dependencies exist
if not exist "frontend\node_modules" (
    echo [INFO] Installing frontend dependencies...
    pushd frontend
    call npm install
    if errorlevel 1 (
        popd
        echo [ERROR] Failed to install frontend dependencies.
        pause
        exit /b 1
    )
    popd
)

:: 6. Launch AuthService (Port 8081, MySQL if .env configured, else H2 fallback)
if defined SPRING_DATASOURCE_PASSWORD (
    echo [2/6] Starting AuthService on port 8081 - MySQL mode...
) else (
    echo [2/6] Starting AuthService on port 8081 - H2 fallback mode...
)
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 8081); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
    if defined SPRING_DATASOURCE_PASSWORD (
        start "SmartTracker - AuthService (8081)" cmd /k java -jar "%AUTH_JAR%"
    ) else (
        start "SmartTracker - AuthService (8081)" cmd /k java -jar "%AUTH_JAR%" --spring.profiles.active=h2
    )
) else (
    echo [INFO] Port 8081 is already in use. Skipping AuthService launch.
)

:: 7. Launch CareerTrackerService (Port 8082)
echo [3/6] Starting CareerTrackerService on port 8082...
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 8082); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
    start "SmartTracker - CareerTrackerService (8082)" cmd /k java -jar "%TRACKER_JAR%"
) else (
    echo [INFO] Port 8082 is already in use. Skipping CareerTrackerService launch.
)

:: 8. Launch Frontend (Port 5173)
echo [4/6] Starting Frontend (Vite) on port 5173...
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 5173); $c.Close(); exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
    pushd frontend
    start "SmartTracker - Frontend (5173)" cmd /k npm run dev
    popd
) else (
    echo [INFO] Port 5173 is already in use. Skipping Frontend launch.
)

:: 9. Wait for HTTP readiness on all 3 services
echo [5/6] Waiting for services to start up...
set /a RETRIES=0
:WAIT_LOOP
set /a RETRIES+=1
if %RETRIES% GTR 45 (
    echo [WARN] Timed out waiting for all services to respond. Check the service windows for errors.
    goto AFTER_WAIT
)
powershell -NoProfile -Command "try { $r1 = Invoke-WebRequest -Uri 'http://localhost:5173' -UseBasicParsing -TimeoutSec 2; $r2 = $false; try { Invoke-WebRequest -Uri 'http://localhost:8081/api/auth/login' -Method Post -ContentType 'application/json' -Body '{}' -UseBasicParsing -TimeoutSec 2 | Out-Null; $r2 = $true } catch { if ($_.Exception.Response) { $r2 = $true } }; $r3 = $false; try { Invoke-WebRequest -Uri 'http://localhost:8082/api/applications' -UseBasicParsing -TimeoutSec 2 | Out-Null; $r3 = $true } catch { if ($_.Exception.Response) { $r3 = $true } }; if ($r1.StatusCode -eq 200 -and $r2 -and $r3) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
    ping -n 3 127.0.0.1 >nul
    goto WAIT_LOOP
)
echo [OK]   All services are up and ready!

:: 10. Seed demo data once (skip if demo account already exists)
if exist "scripts\seed-demo.js" (
    powershell -NoProfile -Command "try { Invoke-RestMethod -Uri 'http://localhost:8081/api/auth/login' -Method Post -ContentType 'application/json' -Body '{\"email\":\"demo@smarttracker.com\",\"password\":\"Demo@12345\"}' -TimeoutSec 3 | Out-Null; exit 0 } catch { exit 1 }" >nul 2>&1
    if errorlevel 1 (
        echo [6/6] Seeding demo data...
        node scripts\seed-demo.js >nul 2>&1
        if errorlevel 1 (
            echo [WARN] Demo data seeding returned an error.
        ) else (
            echo [OK]   Demo account ready: demo@smarttracker.com / Demo@12345
        )
    ) else (
        echo [6/6] Existing demo account detected. Skipping duplicate seeding.
    )
)

:AFTER_WAIT
echo.
echo ============================================================================
echo   Application Ready!
echo   Frontend : http://localhost:5173
echo   Auth API : http://localhost:8081
echo   Tracker  : http://localhost:8082
echo   Demo Login: demo@smarttracker.com / Demo@12345
echo ============================================================================
echo.
start "" "http://localhost:5173"
pause
