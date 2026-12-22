#!/bin/bash
# Standalone test package, deliberately outside the app. JDK 21 and SDK build tools on PATH.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
jar="$ANDROID_HOME/platforms/android-36/android.jar"
javac --release 17 -classpath "$jar" -d "$out" "$here/Sender.java"
d8 --lib "$jar" --min-api 26 --output "$out" "$out/com/incomeos/fixture/Sender.class"
aapt package -F "$out/fixture.apk" -M "$here/AndroidManifest.xml" -I "$jar"
(cd "$out" && aapt add fixture.apk classes.dex)
zipalign -p -f 4 "$out/fixture.apk" "$out/aligned.apk"
export TEMP_PASS=$(node -e "console.log(require('node:crypto').randomUUID())")
keytool -genkeypair -keystore "$out/test.jks" -alias fixture -keyalg RSA -keysize 2048 -validity 2 -dname 'CN=Local Fixture' -storepass:env TEMP_PASS
apksigner sign --ks "$out/test.jks" --ks-pass env:TEMP_PASS --out "$out/sender.apk" "$out/aligned.apk"
apksigner verify "$out/sender.apk"
cp "$out/sender.apk" "$here/sender.apk"
