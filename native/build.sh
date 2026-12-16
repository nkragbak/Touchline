#!/usr/bin/env bash
# Build outside the source tree. See README.md for environment variables.
set -euo pipefail
src=$(cd "$(dirname "$0")" && pwd)
mkdir -p "${1:?Supply an output directory}"
out=$(cd "$1" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
mkdir -p assets res/drawable-nodpi classes win
python3 "$src/bundle.py" assets/index.html
cp "$src/icon.png" res/drawable-nodpi/icon.png
cp assets/index.html win/
cp "$src"/windows/* win/
(
  cd win
  python3 -c 'from PIL import Image; import sys; Image.open(sys.argv[1]).save("game.ico", sizes=[(i,i) for i in [16,32,48,64,128,256]])' "$src/icon.png"
  rsrc -arch amd64 -ico game.ico -o icon.syso
  GOOS=windows GOARCH=amd64 go build -buildvcs=false -trimpath -ldflags="-s -w -H windowsgui" -o "$out/Touchline.exe" .
)
export PATH="$BUILD_TOOLS:$PATH"
aapt2 compile --dir res -o resources.zip
aapt2 link -I "$ANDROID_JAR" --manifest "$src/android/AndroidManifest.xml" -A assets -o unsigned.apk resources.zip
java -jar "$ECJ" -proc:none -1.8 -bootclasspath "$ANDROID_JAR:$BUILD_TOOLS/core-lambda-stubs.jar" -d classes "$src/android/Game.java"
python3 -c 'import shutil;shutil.make_archive("compiled","zip","classes")'
d8 --min-api 26 --lib "$ANDROID_JAR" --output . compiled.zip
python3 -c 'import zipfile;zipfile.ZipFile("unsigned.apk","a").write("classes.dex")'
zipalign -f 4 unsigned.apk aligned.apk
apksigner sign --ks "$KEYSTORE" --ks-pass env:TOUCHLINE_PASS --out Touchline.apk aligned.apk
apksigner verify --verbose Touchline.apk
cp Touchline.apk "$out/"
