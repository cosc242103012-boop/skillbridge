@echo off
REM Runs every check that does not need a database: logic tests, wiring check and the SQLite structure smoke test.
call npm test || exit /b 1
call npm run verify || exit /b 1
echo.
echo All checks passed. For the full gate (type-check and build) run: npm run check:all
