@echo off
setlocal
set "ROOT=%~dp0"
if exist "%ROOT%node-portable\node.exe" set "PATH=%ROOT%node-portable;%PATH%"
node -v >nul 2>&1
if errorlevel 1 (
  echo Node.js not found. See docs\run-on-another-computer.md
  pause
  exit /b 1
)
echo Starting report-service, api and web in separate windows.
echo Wait about 20 seconds, then open http://localhost:3001
start "report-service" /d "%ROOT%report-service" cmd /k npm start
start "api" /d "%ROOT%api" cmd /k npm run start:prod
start "web" /d "%ROOT%web" cmd /k npm start
endlocal
