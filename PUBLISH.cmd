@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo STOP: Node.js is required.
  pause
  exit /b 1
)
set "PATCH=%~1"
if not defined PATCH set /p "PATCH=Full path to extracted patch folder: "
if not defined PATCH exit /b 1
choice /C YN /M "Create local commit after verification"
if errorlevel 2 exit /b 1
node tools\update.mjs publish "%PATCH%"
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" echo STOP: Do not publish.
pause
exit /b %RESULT%
