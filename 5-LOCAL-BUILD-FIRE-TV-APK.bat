@echo off
setlocal EnableDelayedExpansion
title AJIPTV Beta v1.0.14 - Local Amazon Fire TV / Firestick APK Compiler
color 06
cd /d "%~dp0"

for /f "delims=" %%V in ('powershell -NoProfile -Command "(Get-Content 'package.json' -Raw | ConvertFrom-Json).version"') do set "VER=%%V"

echo ========================================================================
echo   AJIPTV Beta v!VER! - Amazon Fire TV / Firestick Signed APK Builder
echo   Package ID: com.ajiptv.firetv (Fire OS 6 / 7 / 8 Compatible)
echo   Keystore:   keystore\ajiptv-release.keystore
echo   Output:     AJIPTV-FireTV-Beta-!VER!.apk
echo ========================================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [*] Installing Node.js LTS via winget...
    winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
    pause
    exit /b 1
)

where javac >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    if exist "C:\Program Files\Eclipse Adoptium" (
        for /d %%D in ("C:\Program Files\Eclipse Adoptium\jdk-17*") do set "JAVA_HOME=%%D"
    )
    if defined JAVA_HOME (
        set "PATH=!JAVA_HOME!\bin;!PATH!"
    ) else (
        echo [*] Installing Eclipse Temurin JDK 17 via winget...
        winget install -e --id EclipseAdoptium.Temurin.17.JDK --accept-package-agreements --accept-source-agreements
        pause
        exit /b 1
    )
)

if not defined ANDROID_HOME (
    if exist "%LOCALAPPDATA%\Android\Sdk" (
        set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
    ) else if exist "%LOCALAPPDATA%\AJIPTV_Android_SDK" (
        set "ANDROID_HOME=%LOCALAPPDATA%\AJIPTV_Android_SDK"
    )
)

if not defined ANDROID_HOME (
    set "ANDROID_HOME=%LOCALAPPDATA%\AJIPTV_Android_SDK"
    mkdir "!ANDROID_HOME!\cmdline-tools" 2>nul
    powershell -NoProfile -ExecutionPolicy Bypass -Command ^
      "$ProgressPreference='SilentlyContinue'; Invoke-WebRequest -Uri 'https://dl.google.com/android/repository/commandlinetools-win-11076708_latest.zip' -OutFile '$env:TEMP\cmdtools.zip'; Expand-Archive -Path '$env:TEMP\cmdtools.zip' -DestinationPath '!ANDROID_HOME!\cmdline-tools' -Force; Move-Item '!ANDROID_HOME!\cmdline-tools\cmdline-tools' '!ANDROID_HOME!\cmdline-tools\latest' -Force"
)

if not exist "!ANDROID_HOME!\platforms\android-34" (
    if exist "!ANDROID_HOME!\cmdline-tools\latest\bin\sdkmanager.bat" (
        (echo y&echo y&echo y&echo y&echo y&echo y) | call "!ANDROID_HOME!\cmdline-tools\latest\bin\sdkmanager.bat" --sdk_root="!ANDROID_HOME!" "platform-tools" "platforms;android-34" "build-tools;34.0.0"
    )
)

set "ANDROID_SDK_ROOT=!ANDROID_HOME!"
set "PATH=!ANDROID_HOME!\platform-tools;!PATH!"

call npm install
if not exist "android" (
    call npx cap add android
) else (
    call npx cap sync android
)

set "ESC_SDK=!ANDROID_HOME:\=\\!"
echo sdk.dir=!ESC_SDK!> "android\local.properties"

call node configure-tv-platform.mjs --target=firetv

cd android
call gradlew.bat clean assembleRelease
if %ERRORLEVEL% NEQ 0 (
    echo [X] Fire TV APK build failed.
    pause
    exit /b 1
)
cd ..

for /r "android\app\build\outputs\apk\release" %%F in (*.apk) do (
    copy /Y "%%F" "AJIPTV-FireTV-Beta-!VER!.apk" >nul
)

echo.
echo [+] SUCCESS! Amazon Fire TV APK ready: "%~dp0AJIPTV-FireTV-Beta-!VER!.apk"
explorer /select,"%~dp0AJIPTV-FireTV-Beta-!VER!.apk"
pause
