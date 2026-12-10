========================================================================
  AJIPTV Beta v1.0.14 — Tri-Platform Suite (Fire TV + Google TV + Windows)
========================================================================

1. ONE-CLICK "PUBLISH NEW UPDATE" SCRIPT (`2-PUBLISH-NEW-UPDATE-TO-GITHUB.bat`)
   - Whenever we add features or fixes in the future (`v1.0.15`, `v1.0.16`...),
     just double-click `2-PUBLISH-NEW-UPDATE-TO-GITHUB.bat`!
   - It automatically calculates the next version number, stamps all files
     (`package.json`, `main.js`, `index.html`, Android `versionCode`),
     creates the `v1.0.15` Git tag, and pushes to GitHub — triggering
     GitHub Cloud to compile & publish ALL THREE installers automatically:
       * `AJIPTV-FireTV-Beta-<ver>.apk`   (Amazon Firestick / Fire TV)
       * `AJIPTV-GoogleTV-Beta-<ver>.apk` (Google TV / Android TV)
       * `AJIPTV-Windows-Beta-<ver>-Setup.exe` (Windows 10/11 Desktop)

2. DEDICATED AMAZON FIRE TV / FIRESTICK APK (`com.ajiptv.firetv`)
   - Compatible with Fire OS 6, Fire OS 7, and Fire OS 8 (`minSdkVersion 22`:
     Fire TV Stick 4K, 4K Max, Fire TV Cube, Fire TV Lite, Toshiba/Insignia
     Fire TV Edition Smart TVs).
   - Note: Applies to Android-based Fire OS devices (Amazon's newer non-Android
     Vega OS uses `.vpkg` packages rather than Android `.apk` files).
   - Dedicated Fire TV Remote mappings:
       * 5-Way D-Pad Ring + Center Select + Back
       * 3-Line `Menu` Button -> Wakes player HUD & opens `[CC]` Subtitles/Audio
       * Hardware `Play/Pause`, `Rewind`, and `Fast-Forward` buttons
   - Fire OS In-App Self-Updater: Automatically picks `AJIPTV-FireTV-*.apk`
     from your GitHub Releases and uses Fire OS's native `FileProvider` /
     `PackageInstaller` flow signed with `keystore/ajiptv-release.keystore`!

3. DIRECT DOWNLOAD URLS FOR THE "DOWNLOADER" APP ON YOUR TVs:
   - First-time upload: Run `1-AUTO-UPLOAD-TO-GITHUB-AND-BUILD-APK.bat` once.
   - On Firestick ("Downloader" app):
     `https://github.com/<your-username>/ajiptv/releases/latest/download/AJIPTV-FireTV-Latest.apk`
   - On Google TV ("Downloader" app):
     `https://github.com/<your-username>/ajiptv/releases/latest/download/AJIPTV-GoogleTV-Latest.apk`
========================================================================
