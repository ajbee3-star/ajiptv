@echo off
setlocal EnableDelayedExpansion
title Wireless ADB Installer for Amazon Firestick / Fire TV & Google TV
color 0A
cd /d "%~dp0"

set "ADB_EXE=adb"
if exist "%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe" set "ADB_EXE=%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe"
if exist "%LOCALAPPDATA%\AJIPTV_Android_SDK\platform-tools\adb.exe" set "ADB_EXE=%LOCALAPPDATA%\AJIPTV_Android_SDK\platform-tools\adb.exe"

echo ============================================================================
echo   AJIPTV Wireless Installer (Amazon Firestick / Fire TV / Google TV)
echo ============================================================================
echo   Choose which device you are installing to:
echo     [1] Amazon Fire TV / Firestick 4K / Fire TV Cube (AJIPTV-FireTV-*.apk)
echo     [2] Google TV / Chromecast / Nvidia Shield       (AJIPTV-GoogleTV-*.apk)
echo ============================================================================
set "CHOICE=1"
set /p CHOICE="Enter 1 or 2 [Default: 1 - Fire TV]: "

set "TARGET_APK="
if "!CHOICE!"=="2" (
    for %%F in (AJIPTV-GoogleTV-*.apk) do set "TARGET_APK=%%F"
) else (
    for %%F in (AJIPTV-FireTV-*.apk) do set "TARGET_APK=%%F"
)

if "!TARGET_APK!"=="" (
    echo [!] Local APK not found in this folder yet.
    echo     Either download it from your GitHub Release via the "Downloader" app on TV,
    echo     or run script 5 ^(Fire TV^) / script 6 ^(Google TV^) to build locally first!
    pause
    exit /b 1
)

echo.
echo   FIRE TV TIP: Go to Settings -^> My Fire TV -^> About, click your Fire TV name
echo   7 times to unlock Developer Options, then turn ON "ADB Debugging"!
echo.
set /p TV_IP="Enter your Firestick / Google TV IP Address (e.g. 192.168.1.50): "

"!ADB_EXE!" connect !TV_IP!:5555
timeout /t 3 >nul
"!ADB_EXE!" -s !TV_IP!:5555 install -r "!TARGET_APK!"

echo.
echo [+] Installed "!TARGET_APK!"! Future updates will install inside AJIPTV!
pause
