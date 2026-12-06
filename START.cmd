@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if not errorlevel 1 goto pythonlauncher
where python >nul 2>&1
if errorlevel 1 (
 echo STOP: Python is required for local server.
 pause
 exit /b 1
)
start "" "http://localhost:8000/"
python -m http.server 8000 --bind 127.0.0.1
exit /b %ERRORLEVEL%
:pythonlauncher
start "" "http://localhost:8000/"
py -m http.server 8000 --bind 127.0.0.1
exit /b %ERRORLEVEL%
