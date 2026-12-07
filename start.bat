@echo off
title AI Digital Twin — Auto Startup
echo ===================================================================
echo               AI DIGITAL TWIN — FULL ECOSYSTEM
echo ===================================================================
echo.
echo Starting all services...
echo [1/3] Starting Backend (Port 5000) with Auto-Triage on Boot...
start "AI Twin — Backend" cmd /k "cd backend && npm run dev"

echo [2/3] Starting Frontend (Port 5173)...
start "AI Twin — Frontend" cmd /k "cd frontend && npm run dev"

echo [3/3] Starting n8n Automation Engine (Port 5678)...
start "AI Twin — n8n" cmd /k "n8n"

echo.
echo ===================================================================
echo All services launched!
echo - Mails will be fetched automatically right now on startup!
echo - Mails will be fetched automatically every 30 minutes!
echo - No manual workflow clicking required.
echo ===================================================================
echo.
pause
