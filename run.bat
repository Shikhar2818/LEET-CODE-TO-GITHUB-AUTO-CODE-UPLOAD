@echo off
setlocal EnableExtensions

set "ROOT=%~dp0"
cd /d "%ROOT%"

echo.
echo  LeetSync - starting dev servers
echo  ==============================
echo.

if not exist "backend\.env" (
  echo  WARNING: backend\.env not found.
  echo  Copy backend\.env.example to backend\.env and configure it first.
  echo.
)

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

echo  Starting backend on http://localhost:8000 ...
start "LeetSync Backend" cmd /k "cd /d "%ROOT%backend" && python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

timeout /t 2 /nobreak >nul

echo  Starting frontend on http://localhost:5173 ...
start "LeetSync Frontend" cmd /k "cd /d "%ROOT%frontend" && npm run dev"

echo.
echo  Dashboard : http://localhost:5173
echo  API health: http://localhost:8000/api/v1/health
echo  API docs  : http://localhost:8000/docs
echo.
echo  Extension : build with "cd extension ^&^& npm run build"
echo              then load extension\dist in chrome://extensions
echo.
echo  Two terminal windows were opened. Close them to stop the servers.
echo.
pause
