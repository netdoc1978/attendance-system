@echo off
cd /d "%~dp0"

:: Kill any existing process using port 3000
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :3000 ^| findstr LISTENING') do (
    echo [INFO] Closing process %%a on port 3000...
    taskkill /PID %%a /F >nul 2>&1
)

echo.
echo ================================================
echo    Hospital Attendance System - Web Launcher
echo ================================================
echo.
echo The system will open in your default browser.
echo.
echo IMPORTANT: Keep this window open while using the system.
echo Press Ctrl+C to stop the server.
echo.
python -m http.server 3000
