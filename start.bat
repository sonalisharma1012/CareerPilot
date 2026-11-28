@echo off
cd /d "%~dp0"
echo Starting CareerPilot...
start "CareerPilot API" /D "%~dp0server" cmd /k "npm run dev"
start "" http://localhost:5173
call npm run dev
pause
