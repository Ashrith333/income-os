#!/bin/bash
set -euo pipefail
test "${INCOME_DISPOSABLE:-}" = yes
[[ "${ANDROID_SERIAL:-}" =~ ^emulator-[0-9]+$ ]]
adb(){ command adb -s "$ANDROID_SERIAL" "$@"; }
test "$(adb emu avd name | head -1 | tr -d '\r')" = "$INCOME_TEST_AVD"
test "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1
test "$(adb shell settings get global airplane_mode_on | tr -d '\r')" = 1
test "$(adb shell am get-started-user-state 0 | tr -d '\r')" = RUNNING_UNLOCKED
app=com.incomeos.pilot; listener="$app/.PilotNotificationListener"
log=".tool-cache/device-native-probe-revoke.log"; mkdir -p .tool-cache
trap 'adb shell cmd notification disallow_listener "$listener" >/dev/null 2>&1 || true' EXIT
adb shell pm grant "$app" android.permission.POST_NOTIFICATIONS
adb shell cmd notification allow_listener "$listener"
timeout 210 adb shell am instrument -w -e disposable yes -e stage revoke com.incomeos.nativeprobe/.Probe > "$log" 2>&1 & runner=$!
for i in $(seq 1 120); do
  if grep -q 'REVOKE_READY' "$log"; then break; fi
  if ! kill -0 "$runner" 2>/dev/null; then cat "$log"; exit 1; fi
  sleep 1
done
grep -q 'REVOKE_READY' "$log"
adb shell cmd notification disallow_listener "$listener"
wait "$runner"
cat "$log"
grep -q 'PASS installed listener probe revoke' "$log"
