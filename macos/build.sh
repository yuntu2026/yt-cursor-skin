#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
out=${1:-build/mac}
app="$out/YT-Cursor.app"
test ! -e "$app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
swiftc -O -target arm64-apple-macos13.0 macos/main.swift -o "$app/Contents/MacOS/CursorStudio"
cp assets/studio.html LICENSE.txt "$app/Contents/Resources/"
cat > "$app/Contents/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>CursorStudio</string>
<key>CFBundleIdentifier</key><string>cn.yuntuagi.cursorstudio</string>
<key>CFBundleName</key><string>YT Cursor</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>1.0.0</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
EOF
codesign -s - --force "$app"
codesign --verify --deep --strict "$app"
ditto -c -k --keepParent "$app" "$out/yt-cursor-skin-mac-arm64.zip"
