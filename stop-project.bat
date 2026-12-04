@echo off
setlocal EnableExtensions
title Smart Career Application Tracker - Stop Services

echo ============================================================================
echo   Stopping Smart Career Application Tracker Services
echo ============================================================================
echo.

for %%P in (8081 8082 5173) do (
    set "FOUND="
    for /f "tokens=5" %%A in ('netstat -ano ^| findstr /R ":%%P .*LISTENING"') do (
        if not "%%A"=="0" (
            set "FOUND=1"
            echo [STOP] Stopping process PID %%A on port %%P...
            taskkill /F /PID %%A >nul 2>&1
        )
    )
    if not defined FOUND (
        echo [INFO] No process listening on port %%P.
    )
)

echo.
echo [DONE] All Smart Career Application Tracker services stopped.
pause
