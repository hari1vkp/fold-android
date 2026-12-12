#!/bin/bash
set -eu
bt=${BT:-/tmp/android-15}
jar=${ANDROID_JAR:-/tmp/android-35/android.jar}
mkdir -p build/classes
java -jar "${ECJ:-/tmp/ecj.jar}" -proc:none -nowarn -8 -classpath "$jar" -d build/classes src/Main.java
"$bt/d8" --min-api 26 --lib "$jar" --output build build/classes/app/fold/pocket/*.class
"$bt/aapt2" compile --dir res -o build/resources.zip
"$bt/aapt2" link -I "$jar" --manifest AndroidManifest.xml -A assets -o build/base.apk build/resources.zip
(cd build && zip -q base.apk classes.dex)
"$bt/zipalign" -f 4 build/base.apk build/aligned.apk
key=${KEYSTORE:-build/fold.keystore}
: "${STOREPASS:?Set STOREPASS for the signing key}"
export STOREPASS
if [ ! -f "$key" ]; then
 keytool -genkeypair -alias fold -keyalg RSA -keystore "$key" -storepass:env STOREPASS -validity 10000 -dname CN=Fold
fi
"$bt/apksigner" sign --ks "$key" --ks-pass env:STOREPASS --out Fold.apk build/aligned.apk
"$bt/apksigner" verify --verbose Fold.apk
