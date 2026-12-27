@echo off
rem Local test: starts the server and the web page, then opens the browser.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js not found. Please install it from https://nodejs.org
  pause
  exit /b 1
)
if not exist "server\node_modules" call npm install --prefix server
if not exist "client\node_modules" call npm install --prefix client

rem Close leftover copies from last time. Only node.exe on ports 3001 and 5173 is closed.
echo Closing old copies...
powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort 3001,5173 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue } | Where-Object { $_.ProcessName -eq 'node' } | Stop-Process -Force"

start "Werewolf server" /D "%~dp0server" cmd /k npm start
start "Werewolf web" /D "%~dp0client" cmd /k npm run dev

echo Waiting for the server...
powershell -NoProfile -Command "for ($i = 0; $i -lt 20; $i++) { try { Invoke-RestMethod http://localhost:3001/health -TimeoutSec 2 | Out-Null; exit 0 } catch { Start-Sleep 1 } }; exit 1"
if errorlevel 1 (
  echo.
  echo The server did not start. Please take a screenshot of the "Werewolf server" window.
  pause
)
ping -n 3 127.0.0.1 >nul
start "" http://localhost:5173
