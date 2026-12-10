@echo off
setlocal EnableDelayedExpansion
title AJIPTV Beta v1.0.14 - 1-Click GitHub Repo Creator, Uploader & Cloud APK Publisher
color 0B
cd /d "%~dp0"

echo ============================================================================
echo   AJIPTV Beta v1.0.14 - Automated GitHub Uploader ^& Cloud APK/EXE Publisher
echo ============================================================================
echo   This wizard will automatically:
echo     1. Connect to your GitHub account (via official GitHub CLI)
echo     2. Create your GitHub repository ^& stamp your repo into AJIPTV's updater
echo     3. Upload all Windows + Google TV files ^& permanent signing keystore
echo     4. Trigger GitHub Cloud Actions to compile ^& publish:
echo          - AJIPTV-GoogleTV-Latest.apk  (Direct Download for Google TV!)
echo          - AJIPTV-Windows-Beta-1.0.14-Setup.exe
echo ============================================================================
echo.

:: 1. Ensure Git is installed
where git >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [*] Git not found. Installing Git for Windows via winget...
    winget install -e --id Git.Git --accept-package-agreements --accept-source-agreements
    echo [!] Please close and re-open this script so Windows refreshes Git in PATH.
    pause
    exit /b 1
)

:: 2. Ensure GitHub CLI (gh) is installed
where gh >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    if exist "C:\Program Files\GitHub CLI\gh.exe" (
        set "PATH=C:\Program Files\GitHub CLI;!PATH!"
    ) else (
        echo [*] GitHub CLI not found. Installing official GitHub CLI ^(gh^) via winget...
        winget install -e --id GitHub.cli --accept-package-agreements --accept-source-agreements
        if exist "C:\Program Files\GitHub CLI\gh.exe" (
            set "PATH=C:\Program Files\GitHub CLI;!PATH!"
        ) else (
            echo [!] Please close and re-open this script so Windows refreshes PATH.
            pause
            exit /b 1
        )
    )
)

:: 3. Authenticate with GitHub if not already logged in
echo [*] Checking GitHub login status...
gh auth status >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [*] Let's sign in to your GitHub account in your web browser...
    gh auth login --web -p https -h github.com
    if %ERRORLEVEL% NEQ 0 (
        echo [X] GitHub login was cancelled or failed.
        pause
        exit /b 1
    )
)

:: Detect logged-in GitHub username automatically
for /f "delims=" %%U in ('gh api user -q .login') do set "GH_USER=%%U"
if "!GH_USER!"=="" (
    echo [X] Could not read GitHub username. Run "gh auth login" and try again.
    pause
    exit /b 1
)

echo.
echo [+] Signed in to GitHub as: !GH_USER!
set "REPO_NAME=ajiptv"
set /p CUSTOM_REPO="Enter repository name [Press Enter for default 'ajiptv']: "
if not "!CUSTOM_REPO!"=="" set "REPO_NAME=!CUSTOM_REPO!"

echo.
echo   TIP: Choose PUBLIC if you want to download the APK directly onto Google TV
echo        using the "Downloader" app or TV browser without typing a token!
echo        ^(No personal Xtream passwords are inside these source files.^)
set "VIS_FLAG=--public"
set /p PRIV_CHOICE="Make repository Public for easy Google TV download? [Y/n]: "
if /i "!PRIV_CHOICE!"=="n" set "VIS_FLAG=--private"

set "FULL_SLUG=!GH_USER!/!REPO_NAME!"
echo.
echo [*] Stamping "!FULL_SLUG!" into www\github-repo.json so both Windows ^& Google TV
echo     auto-updaters know your repository automatically...
(
echo {
echo   "repoSlug": "!FULL_SLUG!"
echo }
) > "www\github-repo.json"

:: 4. Initialize Git repository & commit all source + permanent signing keystore
if not exist ".git" (
    git init -b main
)
git config user.name "!GH_USER!" >nul 2>nul
git config user.email "!GH_USER!@users.noreply.github.com" >nul 2>nul

git add -A
git commit -m "AJIPTV Beta v1.0.14 - Unified Windows & Google TV Release" >nul 2>nul

:: 5. Create GitHub Repository (or push if it already exists)
echo [*] Creating / syncing GitHub repository https://github.com/!FULL_SLUG! ...
gh repo view "!FULL_SLUG!" >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    gh repo create "!REPO_NAME!" !VIS_FLAG! --source=. --remote=origin --push
) else (
    git remote remove origin >nul 2>nul
    git remote add origin "https://github.com/!FULL_SLUG!.git"
    git branch -M main
    git push -u origin main --force
)

if %ERRORLEVEL% NEQ 0 (
    echo [X] Failed to push to GitHub. Check output above.
    pause
    exit /b 1
)

:: Also upload any already-compiled local APK right away if present!
if exist "AJIPTV-GoogleTV-Beta-1.0.14.apk" (
    echo [*] Uploading local pre-built APK to GitHub Release v1.0.14...
    gh release create v1.0.14 "AJIPTV-GoogleTV-Beta-1.0.14.apk" --repo "!FULL_SLUG!" --title "AJIPTV Beta v1.0.14" --notes "Signed Google TV & Windows Release" >nul 2>nul
)

echo.
echo ============================================================================
echo   SUCCESS! Files uploaded ^& GitHub Cloud Build started!
echo.
echo   1. LIVE CLOUD BUILD PROGRESS ^(Takes ~2-3 minutes to finish compiling APK ^& EXE^):
echo      https://github.com/!FULL_SLUG!/actions
echo.
echo   2. DIRECT AMAZON FIRE TV / FIRESTICK DOWNLOAD URL ^(For "Downloader" App^):
echo      https://github.com/!FULL_SLUG!/releases/latest/download/AJIPTV-FireTV-Latest.apk
echo.
echo   3. DIRECT GOOGLE TV / ANDROID TV DOWNLOAD URL ^(For "Downloader" App^):
echo      https://github.com/!FULL_SLUG!/releases/latest/download/AJIPTV-GoogleTV-Latest.apk
echo.
echo      - Open the free "Downloader" app ^(by AFTVnews^) on your Google TV,
echo        enter that URL ^(or go to https://github.com/!FULL_SLUG!/releases^),
echo        and click Install!
echo      - All future updates will happen INSIDE AJIPTV via Settings -^> App Updates!
echo ============================================================================
start "" "https://github.com/!FULL_SLUG!/actions"
pause
