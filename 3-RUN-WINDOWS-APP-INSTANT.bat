@echo off
title Launching AJIPTV Beta v1.0.14 Desktop (Windows)...
cd /d "%~dp0"
set "APP_URL=file:///%~dp0www/index.html"
set "APP_URL=%APP_URL:\=/%"
set "PROFILE_DIR=%LOCALAPPDATA%\AJIPTV_Beta_1_0_9_Profile"
set "BROWSER="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "BROWSER=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if "%BROWSER%"=="" if exist "%ProgramFiles%\Google\Chrome\Application\chrome.exe" set "BROWSER=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if "%BROWSER%"=="" ( start "" "%~dp0www\index.html" & exit /b 0 )
start "" "%BROWSER%" --app="%APP_URL%" --user-data-dir="%PROFILE_DIR%" --enable-features=DocumentPictureInPictureAPI --enable-blink-features=AudioVideoTracks,DocumentPictureInPictureAPI --disable-web-security --allow-running-insecure-content --ignore-certificate-errors --autoplay-policy=no-user-gesture-required --window-size=1540,920
exit /b 0
