@echo off
setlocal EnableExtensions EnableDelayedExpansion
title BanglaGuard AI Detector Launcher
color 0B

REM ============================================================
REM BanglaGuard AI Detector - FINAL Windows launcher v2
REM Put this file in project root beside: apps, README, PROJECT_PLAN, package
REM ============================================================

cd /d "%~dp0"
set "ROOT=%CD%"
set "WEB=%ROOT%\apps\web"
set "PORT=3000"

echo.
echo ============================================================
echo   BanglaGuard AI Detector - Local Server Starter v2
echo ============================================================
echo.
echo Project folder:
echo   %ROOT%
echo.

REM ---------- Check correct folder ----------
if not exist "%WEB%\package.json" (
  echo [ERROR] Could not find apps\web\package.json
  echo.
  echo Put this BAT file inside the main bangla-ai-detector folder,
  echo the same folder where you can see: apps, README, PROJECT_PLAN, package
  echo.
  pause
  exit /b 1
)

REM ---------- Check Node.js and npm ----------
where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not added to PATH.
  echo Install Node.js LTS from https://nodejs.org/ then reopen this BAT.
  echo.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm is not installed or not added to PATH.
  echo Install Node.js LTS from https://nodejs.org/ then reopen this BAT.
  echo.
  pause
  exit /b 1
)

echo [OK] Node:
node -v
echo [OK] npm:
REM IMPORTANT: npm is npm.cmd on Windows; use CALL or the BAT stops here.
call npm -v
echo.

cd /d "%WEB%"

REM ---------- Create .env.local if missing ----------
if not exist ".env.local" (
  echo [SETUP] .env.local not found.
  echo.
  set /p GEMINI_KEY=Paste your Gemini API key and press Enter ^(leave blank for demo fallback^): 
  if "!GEMINI_KEY!"=="" (
    > ".env.local" echo GEMINI_API_KEY=
    >> ".env.local" echo GEMINI_MODEL=gemini-2.5-flash
    >> ".env.local" echo DEMO_FALLBACK=true
    >> ".env.local" echo MAX_TEXT_CHARS=12000
    echo [OK] Created apps\web\.env.local with DEMO_FALLBACK=true
  ) else (
    > ".env.local" echo GEMINI_API_KEY=!GEMINI_KEY!
    >> ".env.local" echo GEMINI_MODEL=gemini-2.5-flash
    >> ".env.local" echo DEMO_FALLBACK=false
    >> ".env.local" echo MAX_TEXT_CHARS=12000
    echo [OK] Created apps\web\.env.local with Gemini enabled
  )
  echo.
) else (
  echo [OK] Found apps\web\.env.local
  echo.
)

REM ---------- Install dependencies if needed ----------
if not exist "node_modules" (
  echo [SETUP] node_modules not found. Running npm install...
  echo This may take a few minutes on first run.
  echo.
  call npm install
  if errorlevel 1 (
    echo.
    echo [ERROR] npm install failed.
    echo Check internet connection and package errors above.
    echo.
    pause
    exit /b 1
  )
  echo.
  echo [OK] npm install completed.
  echo.
) else (
  echo [OK] node_modules found. Skipping npm install.
  echo To force reinstall, delete apps\web\node_modules and run again.
  echo.
)

REM ---------- Show useful links BEFORE server starts ----------
echo ============================================================
echo   BanglaGuard will start now
echo ============================================================
echo.
echo Local web app:
echo   http://localhost:%PORT%
echo.
echo Backend health check:
echo   http://localhost:%PORT%/api/health
echo.
echo API endpoint:
echo   http://localhost:%PORT%/api/analyze
echo.
echo Phone / LAN links ^(use from another device on same WiFi^):
for /f "tokens=2 delims=:" %%A in ('ipconfig ^| findstr /i "IPv4"') do (
  for /f "tokens=*" %%B in ("%%A") do echo   http://%%B:%PORT%
)
echo.
echo If LAN link does not open from phone, allow Node.js through Windows Firewall.
echo.
echo The browser will open automatically. Keep this window open.
echo To stop the server later, press CTRL + C in this window.
echo.
echo ============================================================
echo.

start "" cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:%PORT%"

call npm run dev

echo.
echo Server stopped.
pause
exit /b 0
