@echo off
setlocal EnableExtensions

set "ROOT=%~dp0"
cd /d "%ROOT%"

echo.
echo  LeetSync - install dependencies
echo  ===============================
echo.

where python >nul 2>&1
if errorlevel 1 (
  echo  ERROR: Python not found. Install Python 3.12+ and try again.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo  ERROR: npm not found. Install Node.js 22+ and try again.
  pause
  exit /b 1
)

echo  Installing shared package...
cd /d "%ROOT%shared"
call npm install
if errorlevel 1 goto :failed

echo  Installing frontend...
cd /d "%ROOT%frontend"
call npm install
if errorlevel 1 goto :failed

echo  Installing extension...
cd /d "%ROOT%extension"
call npm install
if errorlevel 1 goto :failed

echo  Installing backend Python dependencies...
cd /d "%ROOT%backend"
python -m pip install -r requirements.txt
if errorlevel 1 goto :failed

echo.
echo  Setup complete.
echo.
if not exist "%ROOT%backend\.env" (
  echo  Next: copy backend\.env.example to backend\.env and set your secrets.
  echo        Then double-click run.bat to start the app.
) else (
  echo  Next: double-click run.bat to start the app.
)
echo.
pause
exit /b 0

:failed
echo.
echo  Setup failed. Check the errors above.
pause
exit /b 1
