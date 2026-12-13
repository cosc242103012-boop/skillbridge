@echo off
REM THE ONE FINAL RUN: installs, checks, builds, tests, migrates safely, seeds, verifies, and runs the real API and browser checks. Writes final-results.txt. First time: run-all-checks-windows.bat --install
cd /d "%~dp0"
node scripts\collect-results.mjs %*
echo.
pause
