# Private Android verification

Use an empty disposable **Linux** Android 13 or 16 AVD with no real accounts, other data or external providers. The scripts require Node 22+, JDK 21, the API 36 SDK platform, Build Tools 36.0.0 and platform-tools on PATH. They do not create a release or use a hosted runner. The native unit test installed by Capacitor is a sample. Only the device protocol exercises the real bridge.

## Build and verify

Run from the repository root. On first setup, run `npm ci` and `npm run android:setup`. For later builds use the sync command below. Wait for each Gradle invocation to exit before syncing again. The generated Cordova plugin directory is replaced by sync.

```sh
npm run android:sync
(cd android && ./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug)
node scripts/check-debug-apk.mjs
bash tests/android/sender/build.sh
```

The APK check rejects stale web assets, verifies the package, signature, backup and share declarations, checks that bridge logging is disabled and scans the packaged client for selected sensitive files and key patterns. It prints the APK checksum. Neither this check nor compiling the test sender establishes a runtime result.

## Device acceptance

Use an explicitly authorized disposable AVD only. Replace the serial and AVD name with its actual values. Check `adb devices`, `adb -s "$ANDROID_SERIAL" emu avd name` and `adb -s "$ANDROID_SERIAL" shell getprop ro.kernel.qemu` before installing. The latter must return 1. The sender uses a temporary signing identity and belongs only on a fresh AVD. It can send two fixed fictional inputs and has no internet permission.

```sh
export ANDROID_SERIAL=emulator-5554 INCOME_TEST_AVD=pilot INCOME_DISPOSABLE=yes
adb -s "$ANDROID_SERIAL" install -r android/app/build/outputs/apk/debug/app-debug.apk
adb -s "$ANDROID_SERIAL" shell 'svc wifi disable; svc data disable; cmd connectivity airplane-mode enable; input keyevent KEYCODE_WAKEUP; svc power stayon true; settings put system screen_off_timeout 600000; wm dismiss-keyguard'
node tests/android/device-ready.mjs
node tests/android/native-launch.mjs
adb -s "$ANDROID_SERIAL" install -g tests/android/sender/sender.apk
node tests/android/device-ready.mjs
node tests/android/pilot-smoke.mjs permissions
node tests/android/pilot-smoke.mjs decisions
node tests/android/pilot-smoke.mjs offline
node tests/android/pilot-smoke.mjs share
node tests/android/pilot-smoke.mjs chooser
```

The readiness guard checks user 0 unlocked, launcher resolution, WebView preparation, airplane mode and the same system_server PID across two observations. The boot-completed flag alone can remain stale after an OS restart. Treat an AVD readiness failure as untested app launch, not an app crash.

The runner checks the installed package digest and attaches only to the pilot debug WebView. It uses the AVD shell for OS permission controls. It changes the pilot's notification settings, disables its listener grant after the permission test and keeps synthetic data on the disposable AVD. Discard the AVD after testing. The direct share intent and actual Android chooser are separate checks. A stage is pending until its assertions pass on that build. Never substitute browser mocks for an AVD run.

The decisions stage exercises the guest forms with a synthetic clock in the installed WebView. It checks the original timestamp after editing, separation of dated, undated and demo entries, and the onward travel denominator before an appointment. It restores the previous test state. It does not change Android system time.


## Widget acceptance (manual launcher check, pending real device)

Use the disposable launcher, long-press the home screen, choose Widgets, and add **Income OS review**. The initial card should show no current shared estimate. Enter a synthetic timed offer through the app, with recorded time less than five minutes old, deadline in two minutes and a positive eligible rate. While parked, explicitly tap **Show estimate on widget** and press Home. Assert the exact source label, rounded net/hour, pickup minutes, recorded time and visible review deadline; never show a live or accepted claim. Tap the widget to open the app, and verify it clears. Publish again and verify clearing on source correction/removal, pause/driving mode, active commitment and local erase. Verify stale data after the displayed deadline and after re-opening/refresh. The Android alarm is intentionally inexact; record any delayed launcher refresh. No exact alarm/overlay permission. Do not count mocked bridge tests or packaging as launcher acceptance. Confirm demo/untimed/expired input cannot publish. Test on API 33 and a supported newer Android before public release.

### Fictional background feed stage (pending real device)
Run `node tests/android/pilot-smoke.mjs background` on the authorized emulator. It arms the existing synthetic-only permission, schedules a five-second delayed self-notification, sends Home, waits for launcher focus and verifies only the own-app synthetic diagnostic result C02 / 30,000 paise per hour before reopening the WebView. No live notification fields are accessed. Disable/revoke clears the result. The stage must actually pass on the matching build before claiming background acceptance; pure Java golden-case parity and compilation are not sufficient.

The synthetic listener disclosure is consent version 2; version 1 cannot process new fixtures. The native-fixture.cjs suite requires a local JDK on JAVA_HOME or PATH.

### Offline native/WebView reference diagnostic

If the pilot's process fails inside the platform WebView or the emulator continually restarts system services, build the independent fixture with `bash tests/android/webview-control/build.sh`. On the same **unlocked disposable AVD only** (verified name, qemu marker and airplane mode), install the signed `tests/android/webview-control/control.apk`. Launch `com.incomeos.webviewcontrol/.Control` and check its native label. Force-stop only this fixture and launch it with action `com.incomeos.webviewcontrol.WEBVIEW`; observe its minimal inline HTML and any crash record. It has no internet permission, custom WebView bridge, or Income OS code. A failing reference helps isolate a platform issue; a working reference redirects diagnosis to the pilot. Neither result substitutes for the pilot acceptance tests. Keep the raw crash minidumps out of Git.
