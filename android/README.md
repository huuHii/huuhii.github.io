# Nopeustesti for Android

Open this folder in Android Studio. Run the app configuration to package the current files from ../nopeustesti and play offline. Rebuild to refresh bundled files.

## Wireless testing on Windows

Pair the phone with Android Studio using Pair Devices Using Wi-Fi. On the phone, use Developer options → Wireless debugging → Pair device with QR code.

For automatic reload on saves, run `$env:NOPEUSTESTI_LIVE='1'; node serve.cjs` in PowerShell in the repository root. After installing the debug app, run these commands with Android SDK platform-tools on PATH. If multiple devices are connected, add `-s SERIAL` after adb.

```
adb devices -l
adb reverse tcp:8000 tcp:8000
adb shell am start -S -n com.huuhii.nopeustesti.debug/com.huuhii.nopeustesti.MainActivity --ez live true
```

This loads the PC version without the performance overlay. Tap the top-right bolt three times quickly to open it. Reapply reverse forwarding after reconnecting. Launch normally from Android Studio to return to packaged assets. Both debug modes share the same local storage origin. In packaged mode the WebView serves those requests from the APK. Release installs and standalone browsers have separate saves.

## Private Android releases on Windows

Run ` .\android\release.ps1 ` from the repository root. This PC uses Android SDK build tools 36.0.0. Send only the signed Nopeustesti-1.apk from android/app/build/outputs/apk/release. Android 11 or newer is required. Install over the previous release to retain local saves. Debug builds have separate saves.

Keep the signing key in %USERPROFILE%\.android\nopeustesti-release private. Back up release.p12 and store the password in a password manager before moving PCs. The password.dpapi file is tied to this Windows account and computer. To copy the password locally in PowerShell, use the following command and clear clipboard history after saving it securely.

```powershell
[System.Net.NetworkCredential]::new('', (Get-Content "$HOME/.android/nopeustesti-release/password.dpapi" | ConvertTo-SecureString)).Password | Set-Clipboard
```

### Connect updates once

1. Upload the signed APK to Google Drive. Set General access to Restricted. Give your friends Viewer access by email and allow downloads. Test with a friend's account. The file ID is the part between /d/ and /view in the Drive sharing link.
2. Keep the spreadsheet private. In Extensions → Apps Script, merge the local [leaderboard script](../nopeustesti/leaderboard-setup.gs) into the bound project. Keep only one doGet. Run setupAndroidUpdates and authorize it. Enter the Android versionCode in AndroidUpdates!A2 and just the Drive file ID in B2. The first build is 1.
3. Deploy as a web app executing as you with access for Anyone. If already deployed, edit the existing deployment and select a new version to keep the URL. Review other handlers before allowing anonymous access. The update endpoint is public. Anyone with the URL can see the build number and file ID. Drive enforces download access separately. Avoid publishing the sheet itself.
4. Open the deployment URL ending in /exec with ?action=android appended in a signed-out browser. Expect JSON with versionCode and fileId. Send friends the original /exec URL without the query. They can long-press the installed game icon, choose Updates, paste it and tap Save and check. For automatic setup on new installs, put the URL alone in android/update-url.txt before building. This ignored file is bundled into the APK and is not secret.
5. For each update, increase versionCode in app/build.gradle.kts and run the release script again. Upload the new signed APK with the same restricted sharing permissions. Update both cells together after checking access. No script redeploy is needed for cell changes. Test by launching the old build without touching the screen. Choose Open Drive, download and open the APK, then confirm Update in Android.

Checks run when the release activity starts. Network errors are silent during automatic checks. If you already touched the game, relaunch or use the Updates shortcut to check again. Android may ask for permission to install from the download app. Only install builds from the creator.
