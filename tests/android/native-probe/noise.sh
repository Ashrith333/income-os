#!/bin/bash
# Run only on the named, explicitly disposable emulator. Host verifies controlled
# sender delivered a notification before the production listener's pending expiry.
set -euo pipefail
test "${INCOME_DISPOSABLE:-}" = yes
[[ "${ANDROID_SERIAL:-}" =~ ^emulator-[0-9]+$ ]]
adb(){ command adb -s "$ANDROID_SERIAL" "$@"; }
test "$(adb emu avd name | head -1 | tr -d '\r')" = "$INCOME_TEST_AVD"
test "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" = 1
test "$(adb shell settings get global airplane_mode_on | tr -d '\r')" = 1
test "$(adb shell am get-started-user-state 0 | tr -d '\r')" = RUNNING_UNLOCKED
app=com.incomeos.pilot; listener="$app/.PilotNotificationListener"; sender=com.incomeos.fixture
log=".tool-cache/device-native-probe-noise.log"; mkdir -p .tool-cache
trap 'adb shell cmd notification disallow_listener "$listener" >/dev/null 2>&1 || true' EXIT
# Confirm the standalone synthetic sender is installed and explicitly allowed.
adb shell pm path "$sender" | grep -q '^package:'
adb shell pm grant "$sender" android.permission.POST_NOTIFICATIONS
if adb shell cmd notification list | grep -q "$sender"; then echo "Remove previous controlled sender notification before arming"; exit 1; fi
adb shell cmd notification allow_listener "$listener"
timeout 150 adb shell am instrument -w -e disposable yes -e stage noise com.incomeos.nativeprobe/.Probe > "$log" 2>&1 & runner=$!
for i in $(seq 1 60); do
  marker=$(grep -oE 'ARMED_NOISE [0-9]+' "$log" | tail -1 | cut -d' ' -f2 || true)
  if [[ "$marker" =~ ^[0-9]+$ ]]; then break; fi
  if ! kill -0 "$runner" 2>/dev/null; then cat "$log"; exit 1; fi
  sleep 1
done
test -n "$marker"
adb shell am start -n "$sender/.Sender" -a com.incomeos.fixture.NOISE
# cmd notification list returns keys; do not persist or inspect any message text.
verified=false
for i in $(seq 1 12); do
  if adb shell cmd notification list | grep -q "$sender"; then
    t=$(adb shell date +%s | tr -d '\r')
    # At least one observed controlled key while the listener was still armed.
    if ((t*1000 >= marker && t*1000-marker < 27000)); then verified=true; break; fi
  fi
  sleep 1
done
wait "$runner"
cat "$log"
test "$verified" = true
grep -q 'PASS installed listener probe noise' "$log"
echo 'PASS controlled off-list matching tag/id posted in armed window; native listener count stayed zero'
