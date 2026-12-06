@echo off
title Unit 5I: Benjamin Franklin — Offline Presentation Server
echo ============================================================
echo   UNIT 5I: BENJAMIN FRANKLIN — PIXEL ADVENTURE MINIGAME
echo   Offline Classroom Presentation Mode (No Internet Needed!)
echo ============================================================
echo.
if not exist "dist\index.html" (
    echo [1/2] Building production bundle...
    call npm run build
)
echo [2/2] Starting local server on http://localhost:4173 ...
echo       Press Ctrl+C to stop after your presentation.
echo.
start "" http://localhost:4173
where python >nul 2>nul
if %errorlevel%==0 (
    python -m http.server 4173 --directory dist
) else (
    npx vite preview --port 4173 --host
)
