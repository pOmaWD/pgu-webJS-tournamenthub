@echo off
setlocal
set "ROOT=%~dp0"
cd /d "%ROOT%"
if exist "%ROOT%node-portable\node.exe" set "PATH=%ROOT%node-portable;%PATH%"
node -v >nul 2>&1
if errorlevel 1 (
  echo Node.js not found. See docs\run-on-another-computer.md
  pause
  exit /b 1
)
node -v
set /p DBPASS=Enter MongoDB Atlas password for user admin and press Enter: 
if "%DBPASS%"=="" (
  echo Password is empty.
  pause
  exit /b 1
)
set "SECRET1=demo-jwt-%RANDOM%%RANDOM%%RANDOM%%RANDOM%"
set "SECRET2=demo-key-%RANDOM%%RANDOM%%RANDOM%%RANDOM%"
set "DBHOST=datashare.byir1cg.mongodb.net"

> "%ROOT%api\.env" echo PORT=4000
>> "%ROOT%api\.env" echo MONGODB_URI=mongodb+srv://admin:%DBPASS%@%DBHOST%/tournamenthub?retryWrites=true^&w=majority
>> "%ROOT%api\.env" echo MONGODB_URI_TEST=mongodb+srv://admin:%DBPASS%@%DBHOST%/tournamenthub_test?retryWrites=true^&w=majority
>> "%ROOT%api\.env" echo JWT_SECRET=%SECRET1%
>> "%ROOT%api\.env" echo WEB_ORIGIN=http://localhost:3001
>> "%ROOT%api\.env" echo REPORT_SERVICE_URL=http://localhost:4100
>> "%ROOT%api\.env" echo REPORT_SERVICE_KEY=%SECRET2%

> "%ROOT%report-service\.env" echo PORT=4100
>> "%ROOT%report-service\.env" echo REPORT_SERVICE_KEY=%SECRET2%

echo.
echo [1/5] npm ci in report-service
cd /d "%ROOT%report-service"
call npm ci
if errorlevel 1 goto fail
echo.
echo [2/5] npm ci in api
cd /d "%ROOT%api"
call npm ci
if errorlevel 1 goto fail
echo.
echo [3/5] npm ci in web
cd /d "%ROOT%web"
call npm ci
if errorlevel 1 goto fail
echo.
echo [4/5] build api
cd /d "%ROOT%api"
call npm run build
if errorlevel 1 goto fail
echo.
echo [5/5] build web
cd /d "%ROOT%web"
call npm run build
if errorlevel 1 goto fail

cd /d "%ROOT%"
echo.
echo Setup finished. Starting the site.
call "%ROOT%start-demo.cmd"
endlocal
exit /b 0

:fail
echo.
echo Step failed, see the message above. Send a screenshot of this window.
pause
exit /b 1
