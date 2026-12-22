#!/bin/bash
# Compile a test-only instrumentation APK, using only the local debug signing
# key; never include the probe or debug key in application/public artifacts.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
jar="$ANDROID_HOME/platforms/android-36/android.jar"
key="${ANDROID_USER_HOME:?Set the disposable Android user directory}/debug.keystore"
test -f "$key"
javac --release 17 -classpath "$jar" -d "$out" "$here/Probe.java"
d8 --lib "$jar" --min-api 26 --output "$out" "$out/com/incomeos/nativeprobe/Probe.class"
aapt package -F "$out/probe.apk" -M "$here/AndroidManifest.xml" -I "$jar"
(cd "$out" && aapt add probe.apk classes.dex)
zipalign -p -f 4 "$out/probe.apk" "$out/aligned.apk"
apksigner sign --ks "$key" --ks-key-alias androiddebugkey --ks-pass pass:android --key-pass pass:android --out "$out/signed.apk" "$out/aligned.apk"
apksigner verify "$out/signed.apk"
cp "$out/signed.apk" "$here/native-probe.apk"
