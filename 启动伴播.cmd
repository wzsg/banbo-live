@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Please install Node.js 24 LTS from nodejs.org and retry.
 pause
 exit /b 1
)
if not exist "node_modules\tiktok-live-connector\dist\index.js" (
 call npm ci --ignore-scripts --no-audit --no-fund
 if errorlevel 1 (
 pause
 exit /b 1
 )
)
node launch.cjs
if errorlevel 1 pause
