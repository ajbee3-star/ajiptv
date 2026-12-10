@echo off
setlocal EnableDelayedExpansion
title AJIPTV - 1-Click Publish New Update to GitHub (Fire TV + Google TV + Windows)
color 0A
cd /d "%~dp0"

echo ============================================================================
echo   AJIPTV - 1-Click Publish Update Wizard ^(v1.0.14 -^> v1.0.15+^)
echo ============================================================================
echo   Automatically bumps version across Windows, Google TV ^& Fire TV,
echo   commits your changes, pushes a new Git tag, and triggers GitHub Cloud
echo   to compile ^& publish all 3 self-updating installers!
echo ============================================================================
echo.

if not exist ".git" (
    echo [!] Git repo not initialized in this folder yet.
    echo     Run "1-AUTO-UPLOAD-TO-GITHUB-AND-BUILD-APK.bat" once first to link GitHub!
    pause
    exit /b 1
)

:: Read current version & compute next patch version via Node (or PowerShell fallback)
for /f "delims=" %%V in ('powershell -NoProfile -Command "$p = Get-Content 'package.json' -Raw | ConvertFrom-Json; $p.version"') do set "CUR_VER=%%V"
for /f "delims=" %%N in ('powershell -NoProfile -Command "$v = '!CUR_VER!'.Split('.'); if($v.Length -ge 3){ $v[2] = [int]$v[2] + 1; $v -join '.' } else { '!CUR_VER!.1' }"') do set "NEXT_VER=%%N"

echo   Current Version : v!CUR_VER!
echo   Suggested Next  : v!NEXT_VER!
echo.
set "TARGET_VER=!NEXT_VER!"
set /p USER_VER="Press ENTER to publish [v!NEXT_VER!] (or type custom version e.g. 1.1.0): "
if not "!USER_VER!"=="" (
    set "TARGET_VER=!USER_VER:v=!"
)

echo.
set "REL_NOTE=AJIPTV Beta v!TARGET_VER! update"
set /p USER_NOTE="Optional release note [Press ENTER for default]: "
if not "!USER_NOTE!"=="" set "REL_NOTE=!USER_NOTE!"

echo.
echo [1/3] Stamping v!TARGET_VER! across package.json, main.js ^& UI badges...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$old='!CUR_VER!'; $new='!TARGET_VER!';" ^
  "$pkg = Get-Content 'package.json' -Raw; $pkg = $pkg -replace ('\"version\":\s*\"' + [regex]::Escape($old) + '\"'), ('\"version\": \"' + $new + '\"'); Set-Content 'package.json' $pkg -Encoding UTF8;" ^
  "foreach($f in @('main.js', 'www/index.html', 'www/ajiptv-tv-remote.js')) { if(Test-Path $f){ $c = Get-Content $f -Raw; $c = $c.Replace($old, $new); Set-Content $f $c -Encoding UTF8 } };" ^
  "Get-ChildItem 'www/ajiptv-*-upgrade.js' | ForEach-Object { $c = Get-Content $_.FullName -Raw; $c = $c.Replace($old, $new); Set-Content $_.FullName $c -Encoding UTF8 }"

echo [2/3] Committing changes ^& creating Git tag v!TARGET_VER!...
git add -A
git commit -m "!REL_NOTE! (v!TARGET_VER!)"
git tag -f "v!TARGET_VER!"

echo [3/3] Pushing commit ^& tag v!TARGET_VER! to GitHub Releases pipeline...
git push origin main
git push origin "v!TARGET_VER!" --force

if %ERRORLEVEL% NEQ 0 (
    echo [X] Git push failed. Check your internet connection or GitHub auth.
    pause
    exit /b 1
)

for /f "delims=" %%R in ('powershell -NoProfile -Command "(Get-Content 'www/github-repo.json' -Raw | ConvertFrom-Json).repoSlug"') do set "REPO_SLUG=%%R"

echo.
echo ============================================================================
echo   PUBLISHED v!TARGET_VER!! GitHub Cloud is now building your new installers:
echo     - AJIPTV-FireTV-Beta-!TARGET_VER!.apk
echo     - AJIPTV-GoogleTV-Beta-!TARGET_VER!.apk
echo     - AJIPTV-Windows-Beta-!TARGET_VER!-Setup.exe
echo.
echo   Once the 2-minute GitHub Action turns green, open AJIPTV on your
echo   Fire TV, Google TV, or Windows PC and it will prompt to update in-app!
echo ============================================================================
if not "!REPO_SLUG!"=="" (
    start "" "https://github.com/!REPO_SLUG!/actions"
)
pause
