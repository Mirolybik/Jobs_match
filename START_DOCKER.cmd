@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
where docker >nul 2>nul
if errorlevel 1 if exist "%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin\docker.exe" set "PATH=%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin;%PATH%"
where docker >nul 2>nul
if errorlevel 1 if exist "%ProgramFiles%\Docker\Docker\resources\bin\docker.exe" set "PATH=%ProgramFiles%\Docker\Docker\resources\bin;%PATH%"
node --version
if errorlevel 1 goto failed
node scripts/setup-env.mjs
if errorlevel 1 goto failed
docker info >nul 2>nul
if errorlevel 1 (
  echo Start Docker Desktop and wait for Engine running.
  goto failed
)
docker compose --env-file backend/.env up -d --build --wait --wait-timeout 180 db app web
if errorlevel 1 goto failed
node scripts/doctor.mjs
if errorlevel 1 goto failed
echo.
echo Open http://localhost:5173
echo Demo accounts require: docker compose --env-file backend/.env exec app npm run db:seed
pause
exit /b 0
:failed
echo.
echo Startup failed. Read the error above and README.md.
docker compose --env-file backend/.env ps
docker compose --env-file backend/.env logs --tail=40 app
pause
exit /b 1
