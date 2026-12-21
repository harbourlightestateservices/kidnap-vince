@echo off
setlocal
cd /d "%~dp0" || exit /b 1
if not exist ".tmp" mkdir ".tmp"
set "TEMP=%CD%\.tmp"
set "TMP=%TEMP%"
node tools\online.mjs --stop %1
if errorlevel 1 pause
