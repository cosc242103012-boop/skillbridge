@echo off
REM SkillBridge one-time setup for Windows. Run from the project folder (double-click or: setup-windows.bat)
REM Needs: Node.js 20+ (https://nodejs.org) and PostgreSQL running locally. Read docs\WINDOWS_SETUP.md first.
where node >nul 2>nul || (echo Node.js was not found. Install Node.js 20 or newer from https://nodejs.org & exit /b 1)
if not exist backend\.env (copy .env.example backend\.env >nul & echo Created backend\.env. OPEN IT, set DATABASE_URL and the CHANGE_ME passwords, then run this script again. & exit /b 0)
call npm run install:all || exit /b 1
call npm run db:setup || exit /b 1
echo.
echo Setup finished. Start the app in two windows:  npm run dev:backend   and   npm run dev:frontend
