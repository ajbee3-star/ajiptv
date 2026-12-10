import fs from 'fs';
import path from 'path';

const root = process.cwd();
const androidDir = path.join(root, 'android');
const androidAppDir = path.join(androidDir, 'app');
const androidMain = path.join(androidAppDir, 'src', 'main');

if (!fs.existsSync(androidMain)) {
  console.error('[!] android/ directory not found. Run "npx cap add android" first.');
  process.exit(1);
}

// Parse --target=firetv | --target=googletv
const targetArg = process.argv.find(a => a.startsWith('--target='));
const TARGET = (targetArg ? targetArg.split('=')[1] : 'googletv').toLowerCase();
const IS_FIRE_TV = TARGET === 'firetv';

const APP_ID = IS_FIRE_TV ? 'com.ajiptv.firetv' : 'com.ajiptv.googletv';
const APP_LABEL = 'AJIPTV';
const UA_PLATFORM = IS_FIRE_TV ? 'Linux; Android 11; AFTKA Amazon Fire TV' : 'Linux; Android TV; GoogleTV';
const BANNER_FILE = IS_FIRE_TV ? 'firetv_banner.png' : 'tv_banner.png';

console.log(`[*] Configuring Android TV Target: ${IS_FIRE_TV ? 'AMAZON FIRE TV (Fire OS 6/7/8)' : 'GOOGLE TV / ANDROID TV'} (${APP_ID})`);

const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const verStr = pkg.version || '1.0.14';
const parts = verStr.split('.').map(n => parseInt(n, 10) || 0);
const computedVersionCode = (parts[0] || 1) * 10000 + (parts[1] || 0) * 100 + (parts[2] || 14);

// 0. Sync capacitor.config.json appId so Capacitor Bridge matches target package
const capCfgPath = path.join(root, 'capacitor.config.json');
if (fs.existsSync(capCfgPath)) {
  const capCfg = JSON.parse(fs.readFileSync(capCfgPath, 'utf8'));
  capCfg.appId = APP_ID;
  fs.writeFileSync(capCfgPath, JSON.stringify(capCfg, null, 2), 'utf8');
}
const capAssetsCfg = path.join(androidMain, 'assets', 'capacitor.config.json');
if (fs.existsSync(capAssetsCfg)) {
  const capCfg2 = JSON.parse(fs.readFileSync(capAssetsCfg, 'utf8'));
  capCfg2.appId = APP_ID;
  fs.writeFileSync(capAssetsCfg, JSON.stringify(capCfg2, null, 2), 'utf8');
}

// 1. Copy Permanent Signing Keystore into android/app/ajiptv-release.keystore
const ksSrc = path.join(root, 'keystore', 'ajiptv-release.keystore');
const ksDst = path.join(androidAppDir, 'ajiptv-release.keystore');
if (fs.existsSync(ksSrc)) {
  fs.copyFileSync(ksSrc, ksDst);
  console.log(`[+] Locked permanent signing keystore -> android/app/ajiptv-release.keystore`);
}

// 2. Patch android/app/build.gradle: applicationId, namespace, minSdkVersion (22 for Fire OS 6+ compatibility!), versionCode, versionName & permanent keystore
const buildGradlePath = path.join(androidAppDir, 'build.gradle');
if (fs.existsSync(buildGradlePath)) {
  let bg = fs.readFileSync(buildGradlePath, 'utf8');

  bg = bg.replace(/namespace\s+"[^"]*"/, 'namespace "com.ajiptv.googletv"');
  bg = bg.replace(/applicationId\s+"[^"]*"/, `applicationId "${APP_ID}"`);
  bg = bg.replace(/versionCode\s+\d+/, `versionCode ${computedVersionCode}`);
  bg = bg.replace(/versionName\s+"[^"]*"/, `versionName "${verStr}"`);

  if (!bg.includes('ajiptvRelease')) {
    const signingBlock = `
    signingConfigs {
        ajiptvRelease {
            storeFile file("ajiptv-release.keystore")
            storeType "PKCS12"
            storePassword System.getenv("AJIPTV_KEYSTORE_PASSWORD") ?: "AJIPTV2026!Key"
            keyAlias System.getenv("AJIPTV_KEY_ALIAS") ?: "ajiptv_release"
            keyPassword System.getenv("AJIPTV_KEY_PASSWORD") ?: "AJIPTV2026!Key"
            enableV1Signing true
            enableV2Signing true
            enableV3Signing true
        }
    }
`;
    bg = bg.replace(/buildTypes\s*\{/, `${signingBlock}\n    buildTypes {\n        debug {\n            signingConfig signingConfigs.ajiptvRelease\n        }`);
    bg = bg.replace(/release\s*\{/, `release {\n            signingConfig signingConfigs.ajiptvRelease`);
  }
  fs.writeFileSync(buildGradlePath, bg, 'utf8');
  console.log(`[+] Patched build.gradle -> applicationId="${APP_ID}", versionCode=${computedVersionCode}, versionName="${verStr}"`);
}

// Also ensure variables.gradle supports Fire OS 6/7/8 (minSdkVersion = 22)
const varsGradlePath = path.join(androidDir, 'variables.gradle');
if (fs.existsSync(varsGradlePath)) {
  let vg = fs.readFileSync(varsGradlePath, 'utf8');
  vg = vg.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 22');
  fs.writeFileSync(varsGradlePath, vg, 'utf8');
}

// 3. Copy 320x180 TV Banner & Multi-Density Launcher Icons (Fire OS & Google TV compliant)
const dstDrawable = path.join(androidMain, 'res', 'drawable-xhdpi');
const dstDrawableBase = path.join(androidMain, 'res', 'drawable');
fs.mkdirSync(dstDrawable, { recursive: true });
fs.mkdirSync(dstDrawableBase, { recursive: true });

const bannerSrc = path.join(root, 'tv-res', 'drawable-xhdpi', BANNER_FILE);
const fallbackBanner = path.join(root, 'tv-res', 'drawable-xhdpi', 'tv_banner.png');
const chosenBanner = fs.existsSync(bannerSrc) ? bannerSrc : fallbackBanner;
if (fs.existsSync(chosenBanner)) {
  fs.copyFileSync(chosenBanner, path.join(dstDrawable, 'tv_banner.png'));
  fs.copyFileSync(chosenBanner, path.join(dstDrawableBase, 'tv_banner.png'));
  console.log(`[+] Installed 320x180 TV Home Banner (${BANNER_FILE})`);
}

const iconSrc = path.join(root, 'tv-res', 'mipmap-xxxhdpi', 'ic_launcher.png');
if (fs.existsSync(iconSrc)) {
  for (const dir of ['mipmap-mdpi', 'mipmap-hdpi', 'mipmap-xhdpi', 'mipmap-xxhdpi', 'mipmap-xxxhdpi', 'drawable-hdpi', 'drawable-xhdpi', 'drawable-xxhdpi']) {
    const p = path.join(androidMain, 'res', dir);
    fs.mkdirSync(p, { recursive: true });
    fs.copyFileSync(iconSrc, path.join(p, 'ic_launcher.png'));
    fs.copyFileSync(iconSrc, path.join(p, 'ic_launcher_round.png'));
    fs.copyFileSync(iconSrc, path.join(p, 'ic_launcher_foreground.png'));
  }
}

// Ensure strings.xml has clean AJIPTV app_name
const valuesDir = path.join(androidMain, 'res', 'values');
fs.mkdirSync(valuesDir, { recursive: true });
const stringsXmlPath = path.join(valuesDir, 'strings.xml');
const stringsXml = `<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">${APP_LABEL}</string>
    <string name="title_activity_main">${APP_LABEL}</string>
    <string name="package_name">${APP_ID}</string>
    <string name="custom_url_scheme">${APP_ID}</string>
</resources>
`;
fs.writeFileSync(stringsXmlPath, stringsXml, 'utf8');

// 4. Write res/xml/file_paths.xml
const xmlDir = path.join(androidMain, 'res', 'xml');
fs.mkdirSync(xmlDir, { recursive: true });
const filePathsXml = `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <files-path name="my_images" path="." />
    <cache-path name="my_cache_images" path="." />
    <cache-path name="apk_updates" path="updates/" />
    <external-files-path name="ext_files" path="." />
    <external-cache-path name="ext_cache" path="." />
</paths>
`;
fs.writeFileSync(path.join(xmlDir, 'file_paths.xml'), filePathsXml, 'utf8');

// 5. Write Universal Fire TV + Google TV AndroidManifest.xml
//    - Declares BOTH `LAUNCHER` (required by Amazon Fire OS Launcher!) AND `LEANBACK_LAUNCHER` (required by Google TV & Fire TV Leanback rows!)
//    - Marks touchscreen, faketouch, camera, location, microphone, telephony as `required="false"` so Amazon Firesticks never reject the APK!
const manifestXml = `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Amazon Fire TV & Google TV Hardware Feature Declarations (all non-TV sensors optional!) -->
    <uses-feature android:name="android.software.leanback" android:required="false" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
    <uses-feature android:name="android.hardware.faketouch" android:required="false" />
    <uses-feature android:name="android.hardware.telephony" android:required="false" />
    <uses-feature android:name="android.hardware.camera" android:required="false" />
    <uses-feature android:name="android.hardware.nfc" android:required="false" />
    <uses-feature android:name="android.hardware.location.gps" android:required="false" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />
    <uses-feature android:name="android.hardware.sensor" android:required="false" />
    <uses-feature android:name="android.hardware.wifi" android:required="false" />

    <!-- Network, WakeLock & In-App Self-Updater Permissions -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />
    <uses-permission android:name="android.permission.UPDATE_PACKAGES_WITHOUT_USER_ACTION" />

    <application
        android:allowBackup="true"
        android:banner="@drawable/tv_banner"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:largeHeap="true"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:supportsRtl="true"
        android:theme="@style/AppTheme"
        android:usesCleartextTraffic="true">

        <activity
            android:name="com.ajiptv.googletv.MainActivity"
            android:banner="@drawable/tv_banner"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation"
            android:exported="true"
            android:keepScreenOn="true"
            android:label="@string/app_name"
            android:launchMode="singleTask"
            android:resizeableActivity="true"
            android:screenOrientation="sensorLandscape"
            android:supportsPictureInPicture="true"
            android:theme="@style/AppTheme.NoActionBarLaunch">

            <!-- Amazon Fire TV Launcher & Android Home Screen -->
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>

            <!-- Google TV & Fire TV Leanback Home Row -->
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />
            </intent-filter>
        </activity>

        <receiver
            android:name="com.ajiptv.googletv.ApkInstallReceiver"
            android:exported="false" />

        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>
</manifest>
`;
fs.writeFileSync(path.join(androidMain, 'AndroidManifest.xml'), manifestXml, 'utf8');

// 6. Write ApkInstallReceiver.java & MainActivity.java (with Fire TV + Google TV Platform Detection & Self-Update Engine!)
const javaDir = path.join(androidMain, 'java', 'com', 'ajiptv', 'googletv');
fs.mkdirSync(javaDir, { recursive: true });

const receiverJava = `package com.ajiptv.googletv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.widget.Toast;

public class ApkInstallReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirmIntent = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirmIntent != null) {
                confirmIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(confirmIntent);
            }
        } else if (status == PackageInstaller.STATUS_SUCCESS) {
            Toast.makeText(context, "AJIPTV updated! Relaunching...", Toast.LENGTH_LONG).show();
        } else {
            String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            Toast.makeText(context, "Update install aborted: " + (msg != null ? msg : status), Toast.LENGTH_LONG).show();
        }
    }
}
`;
fs.writeFileSync(path.join(javaDir, 'ApkInstallReceiver.java'), receiverJava, 'utf8');

const flavorFlag = IS_FIRE_TV ? 'firetv' : 'googletv';

const mainActivityJava = `package com.ajiptv.googletv;

import android.app.PendingIntent;
import android.app.PictureInPictureParams;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Rational;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import com.getcapacitor.BridgeActivity;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

public class MainActivity extends BridgeActivity {
    private static final String BUILD_FLAVOR = "${flavorFlag}";
    private long lastBackPressMs = 0;
    private File pendingDownloadedApk = null;

    private boolean isAmazonFireDevice() {
        if ("firetv".equals(BUILD_FLAVOR)) return true;
        String man = Build.MANUFACTURER != null ? Build.MANUFACTURER.toLowerCase() : "";
        String mod = Build.MODEL != null ? Build.MODEL.toLowerCase() : "";
        return man.contains("amazon") || mod.startsWith("aft");
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        );

        WebView webView = getBridge().getWebView();
        if (webView != null) {
            WebSettings ws = webView.getSettings();
            ws.setJavaScriptEnabled(true);
            ws.setDomStorageEnabled(true);
            ws.setDatabaseEnabled(true);
            ws.setMediaPlaybackRequiresUserGesture(false);
            ws.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
            ws.setAllowFileAccess(true);
            ws.setAllowContentAccess(true);
            ws.setAllowUniversalAccessFromFileURLs(true);
            ws.setAllowFileAccessFromFileURLs(true);
            ws.setLoadWithOverviewMode(true);
            ws.setUseWideViewPort(true);
            ws.setUserAgentString("AJIPTV/${verStr}-beta (${UA_PLATFORM}) VLC/3.0.20 ExoPlayerLib/2.19.1");

            webView.setFocusable(true);
            webView.setFocusableInTouchMode(true);
            webView.requestFocus();
            webView.addJavascriptInterface(new AndroidTvJsBridge(), "AndroidTvBridge");
        }
    }

    // Intercept Amazon Fire TV Remote Menu Button (KEYCODE_MENU = 82) & Play/Pause (KEYCODE_MEDIA_PLAY_PAUSE = 85) cleanly!
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            int keyCode = event.getKeyCode();
            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            if (wv != null) {
                if (keyCode == KeyEvent.KEYCODE_MENU) {
                    wv.evaluateJavascript("window.onFireTvMenuKey && window.onFireTvMenuKey();", null);
                    return true;
                } else if (keyCode == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE) {
                    wv.evaluateJavascript("window.onTvMediaKey && window.onTvMediaKey('playpause');", null);
                    return true;
                } else if (keyCode == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD) {
                    wv.evaluateJavascript("window.onTvMediaKey && window.onTvMediaKey('ff');", null);
                    return true;
                } else if (keyCode == KeyEvent.KEYCODE_MEDIA_REWIND) {
                    wv.evaluateJavascript("window.onTvMediaKey && window.onTvMediaKey('rew');", null);
                    return true;
                }
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (pendingDownloadedApk != null && pendingDownloadedApk.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || getPackageManager().canRequestPackageInstalls()) {
                File apkToInstall = pendingDownloadedApk;
                pendingDownloadedApk = null;
                installApkViaPackageInstaller(apkToInstall);
            }
        }
    }

    private void notifyUpdaterJs(String state, int percent, String message) {
        runOnUiThread(() -> {
            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            if (wv != null) {
                String safeMsg = message == null ? "" : message.replace("\\\\", "\\\\\\\\").replace("'", "\\\\'");
                String js = "window.onNativeApkUpdateProgress && window.onNativeApkUpdateProgress('"
                    + state + "', " + percent + ", '" + safeMsg + "');";
                wv.evaluateJavascript(js, null);
            }
        });
    }

    private void openUnknownAppsPermissionScreen() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                Intent permIntent = new Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + getPackageName())
                );
                startActivity(permIntent);
                return;
            } catch (Exception ignored) {}
        }
        // Fire OS 6 / restricted OEM Settings fallback
        try {
            startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS));
        } catch (Exception e) {
            Toast.makeText(this, "Enable 'Apps from Unknown Sources' under My Fire TV -> Developer Options", Toast.LENGTH_LONG).show();
        }
    }

    private void installApkViaPackageInstaller(File apkFile) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
                pendingDownloadedApk = apkFile;
                notifyUpdaterJs("permission_needed", 100, "Allow AJIPTV in 'Install Unknown Apps', then press Back to finish installing...");
                openUnknownAppsPermissionScreen();
                return;
            }

            // On Fire OS 6/7, ACTION_VIEW via FileProvider displays Amazon's clean native Fire TV "Install / Cancel" dialog reliably;
            // On Android 10+ / Google TV / Fire OS 8, PackageInstaller Session commits smoothly!
            if (isAmazonFireDevice() && Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
                Uri apkUri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", apkFile);
                Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                viewIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                notifyUpdaterJs("installing", 100, "Opening Fire TV Package Installer...");
                startActivity(viewIntent);
                return;
            }

            PackageInstaller packageInstaller = getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(
                PackageInstaller.SessionParams.MODE_FULL_INSTALL
            );
            params.setAppPackageName(getPackageName());
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            }

            int sessionId = packageInstaller.createSession(params);
            PackageInstaller.Session session = packageInstaller.openSession(sessionId);

            try (InputStream in = new FileInputStream(apkFile);
                 OutputStream out = session.openWrite("ajiptv_update.apk", 0, apkFile.length())) {
                byte[] buffer = new byte[65536];
                int c;
                while ((c = in.read(buffer)) != -1) {
                    out.write(buffer, 0, c);
                }
                session.fsync(out);
            }

            Intent callbackIntent = new Intent(this, ApkInstallReceiver.class);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                flags |= PendingIntent.FLAG_MUTABLE;
            }
            PendingIntent pendingIntent = PendingIntent.getBroadcast(this, sessionId, callbackIntent, flags);
            notifyUpdaterJs("installing", 100, "Launching TV Package Installer...");
            session.commit(pendingIntent.getIntentSender());
            session.close();
        } catch (Exception e) {
            try {
                Uri apkUri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", apkFile);
                Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                viewIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(viewIntent);
            } catch (Exception inner) {
                notifyUpdaterJs("error", 0, "Install error: " + inner.getMessage());
            }
        }
    }

    public class AndroidTvJsBridge {
        @JavascriptInterface
        public String getPlatformFlavor() {
            return isAmazonFireDevice() ? "firetv" : "googletv";
        }

        @JavascriptInterface
        public String getInstalledVersionInfo() {
            try {
                PackageInfo pInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
                long vCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P ? pInfo.getLongVersionCode() : pInfo.versionCode;
                return pInfo.versionName + "|" + vCode + "|" + getPlatformFlavor();
            } catch (Exception e) {
                return "${verStr}|${computedVersionCode}|" + getPlatformFlavor();
            }
        }

        @JavascriptInterface
        public boolean canInstallApks() {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                return getPackageManager().canRequestPackageInstalls();
            }
            return true;
        }

        @JavascriptInterface
        public void openUnknownSourcesSettings() {
            runOnUiThread(() -> openUnknownAppsPermissionScreen());
        }

        @JavascriptInterface
        public void enterNativeTvPip() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    try {
                        PictureInPictureParams params = new PictureInPictureParams.Builder()
                            .setAspectRatio(new Rational(16, 9))
                            .build();
                        enterPictureInPictureMode(params);
                    } catch (Exception ignored) {
                        Toast.makeText(MainActivity.this, "Picture-in-Picture is not supported on this Fire OS firmware.", Toast.LENGTH_SHORT).show();
                    }
                }
            });
        }

        @JavascriptInterface
        public void downloadAndInstallApk(final String apkUrl, final String authToken) {
            new Thread(() -> {
                HttpURLConnection conn = null;
                try {
                    notifyUpdaterJs("downloading", 1, "Connecting to GitHub Release server...");
                    URL currentUrl = new URL(apkUrl);
                    int redirects = 0;

                    while (redirects < 6) {
                        conn = (HttpURLConnection) currentUrl.openConnection();
                        conn.setInstanceFollowRedirects(false);
                        conn.setConnectTimeout(15000);
                        conn.setReadTimeout(30000);
                        conn.setRequestProperty("User-Agent", "AJIPTV-Updater/${verStr}");
                        conn.setRequestProperty("Accept", "application/octet-stream");
                        if (authToken != null && !authToken.trim().isEmpty()) {
                            conn.setRequestProperty("Authorization", "Bearer " + authToken.trim());
                        }
                        int code = conn.getResponseCode();
                        if (code == HttpURLConnection.HTTP_MOVED_TEMP
                            || code == HttpURLConnection.HTTP_MOVED_PERM
                            || code == HttpURLConnection.HTTP_SEE_OTHER
                            || code == 307 || code == 308) {
                            String loc = conn.getHeaderField("Location");
                            conn.disconnect();
                            currentUrl = new URL(currentUrl, loc);
                            redirects++;
                            continue;
                        }
                        break;
                    }

                    int status = conn.getResponseCode();
                    if (status != HttpURLConnection.HTTP_OK) {
                        notifyUpdaterJs("error", 0, "Download HTTP error " + status);
                        return;
                    }

                    long totalBytes = conn.getContentLengthLong();
                    File updatesDir = new File(getCacheDir(), "updates");
                    if (!updatesDir.exists()) updatesDir.mkdirs();
                    File outApk = new File(updatesDir, "ajiptv-latest-update.apk");
                    if (outApk.exists()) outApk.delete();

                    try (InputStream in = conn.getInputStream();
                         FileOutputStream fos = new FileOutputStream(outApk)) {
                        byte[] buf = new byte[65536];
                        long downloaded = 0;
                        int lastReportedPct = -1;
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            fos.write(buf, 0, n);
                            downloaded += n;
                            int pct = totalBytes > 0 ? (int) ((downloaded * 100L) / totalBytes) : 50;
                            if (pct != lastReportedPct) {
                                lastReportedPct = pct;
                                double mbDone = downloaded / (1024.0 * 1024.0);
                                double mbTot = totalBytes > 0 ? totalBytes / (1024.0 * 1024.0) : 0;
                                String msg = totalBytes > 0
                                    ? String.format("Downloading update... %.1f / %.1f MB (%d%%)", mbDone, mbTot, pct)
                                    : String.format("Downloading update... %.1f MB", mbDone);
                                notifyUpdaterJs("downloading", pct, msg);
                            }
                        }
                        fos.flush();
                    }

                    try (FileInputStream checkIn = new FileInputStream(outApk)) {
                        int b0 = checkIn.read();
                        int b1 = checkIn.read();
                        if (b0 != 0x50 || b1 != 0x4B) {
                            notifyUpdaterJs("error", 0, "Downloaded file is not a valid APK package.");
                            return;
                        }
                    }

                    notifyUpdaterJs("downloaded", 100, "Download verified! Starting installer...");
                    runOnUiThread(() -> installApkViaPackageInstaller(outApk));
                } catch (Exception e) {
                    notifyUpdaterJs("error", 0, "Update failed: " + e.getMessage());
                } finally {
                    if (conn != null) conn.disconnect();
                }
            }).start();
        }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean isInPictureInPictureMode, Configuration newConfig) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig);
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.evaluateJavascript(
                "window.onGoogleTvPipChanged && window.onGoogleTvPipChanged(" + isInPictureInPictureMode + ");",
                null
            );
        }
    }

    @Override
    public void onBackPressed() {
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            webView.evaluateJavascript(
                "(function(){ return window.handleGoogleTvBack ? window.handleGoogleTvBack() : false; })()",
                result -> {
                    if (!"true".equals(result)) {
                        long now = System.currentTimeMillis();
                        if (now - lastBackPressMs < 2200) {
                            finish();
                        } else {
                            lastBackPressMs = now;
                            Toast.makeText(MainActivity.this, "Press Back again to exit AJIPTV", Toast.LENGTH_SHORT).show();
                        }
                    }
                }
            );
        } else {
            super.onBackPressed();
        }
    }
}
`;

fs.writeFileSync(path.join(javaDir, 'MainActivity.java'), mainActivityJava, 'utf8');
console.log(`[+] Configured MainActivity.java & AndroidManifest.xml for target=${TARGET.toUpperCase()}!`);
