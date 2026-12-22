#!/bin/bash
# Build a disposable no-network reference app, not the Income OS package.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
jar="$ANDROID_HOME/platforms/android-36/android.jar"
javac --release 17 -classpath "$jar" -d "$out" "$here/Control.java"
d8 --lib "$jar" --min-api 26 --output "$out" "$out/com/incomeos/webviewcontrol/Control.class"
aapt package -F "$out/control.apk" -M "$here/AndroidManifest.xml" -I "$jar"
(cd "$out" && aapt add control.apk classes.dex)
zipalign -p -f 4 "$out/control.apk" "$out/aligned.apk"
export TEMP_PASS=$(node -e "console.log(require('node:crypto').randomUUID())")
keytool -genkeypair -keystore "$out/test.jks" -alias fixture -keyalg RSA -keysize 2048 -validity 2 -dname 'CN=Offline Control' -storepass:env TEMP_PASS
apksigner sign --ks "$out/test.jks" --ks-pass env:TEMP_PASS --out "$out/signed.apk" "$out/aligned.apk"
apksigner verify "$out/signed.apk"
cp "$out/signed.apk" "$here/control.apk"
