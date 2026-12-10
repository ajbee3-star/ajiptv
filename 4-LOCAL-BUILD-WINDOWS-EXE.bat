@echo off
title AJIPTV Beta v1.0.14 - Local Windows Setup.exe Builder
color 0B
cd /d "%~dp0"
call npm install
call npm run dist:win
explorer "%~dp0dist"
pause
