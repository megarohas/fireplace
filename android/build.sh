#!/bin/sh
# Собирает APK для телефона, планшета и телевизора: npm run dist:android
#
# Без Gradle: нужны только Android SDK (build-tools и platforms) и JDK 17+.
#   aapt2 — ресурсы и файлы страницы, javac и d8 — код, apksigner — подпись.
#   SDK, KEYSTORE и KEYSTORE_PASS можно задать снаружи.
set -e
cd "$(dirname "$0")/.."

SDK=${SDK:-${ANDROID_HOME:-$HOME/Library/Android/sdk}}
TOOLS=$(ls -d "$SDK"/build-tools/*.0.0 | sort -V | tail -1)
PLATFORM=$(ls -d "$SDK"/platforms/android-* | sort -V | tail -1)/android.jar
KEYSTORE=${KEYSTORE:-$HOME/.android/debug.keystore}
VERSION=$(node -p "require('./package.json').version")
# 1.2.3 → 10203: Android сравнивает версии по этому числу
CODE=$(node -p "require('./package.json').version.split('.').reduce((a, b) => a * 100 + +b, 0)")
OUT=dist/android-build
APK=dist/Fireplace-$VERSION-android.apk
if [ -x /usr/libexec/java_home ]; then JAVA_HOME=$(/usr/libexec/java_home -v 17); export JAVA_HOME; PATH=$JAVA_HOME/bin:$PATH; fi

rm -rf "$OUT" && mkdir -p "$OUT/www" "$OUT/classes"

# страница: те же файлы, что и на компьютере, и только нужные части библиотек
cp index.html style.css renderer.js "$OUT/www/"
cp -R src assets "$OUT/www/"
for f in three/build/three.module.js three/build/three.core.js three/examples/jsm/postprocessing/Pass.js \
         three/examples/jsm/math/ImprovedNoise.js three-mesh-bvh/build/index.module.js; do
  mkdir -p "$OUT/www/node_modules/$(dirname $f)" && cp "node_modules/$f" "$OUT/www/node_modules/$f"
done

"$TOOLS/aapt2" compile --dir android/res -o "$OUT/res.zip"
"$TOOLS/aapt2" link -I "$PLATFORM" --manifest android/AndroidManifest.xml --replace-version --version-code "$CODE" --version-name "$VERSION" \
  -0 webp -0 flac -A "$OUT/www" -o "$OUT/app.apk" "$OUT/res.zip"
javac -source 8 -target 8 -parameters -Xlint:-options -encoding UTF-8 -bootclasspath "$PLATFORM:$TOOLS/core-lambda-stubs.jar" \
  -d "$OUT/classes" $(find android/src -name '*.java')
"$TOOLS/d8" --release --min-api 24 --lib "$PLATFORM" --output "$OUT" $(find "$OUT/classes" -name '*.class')
(cd "$OUT" && zip -q app.apk classes.dex)
"$TOOLS/zipalign" -f -p 4 "$OUT/app.apk" "$OUT/aligned.apk"
"$TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass "pass:${KEYSTORE_PASS:-android}" --out "$APK" "$OUT/aligned.apk"
rm -rf "$OUT" "$APK.idsig"
ls -lh "$APK"
