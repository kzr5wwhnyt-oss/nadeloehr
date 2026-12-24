#!/bin/bash
# Baut Nadelöhr.app neben dieses Projekt
set -e; cd "$(dirname "$0")/.."; Z="$PWD/Nadelöhr.app"; T="$(mktemp -d)"
swiftc -O mac/main.swift -o "$T/Nadeloehr"
mkdir -p "$T/i.iconset"; for s in 16 32 128 256 512; do sips -z $s $s app/icons/icon-1024.png --out "$T/i.iconset/icon_${s}x$s.png" >/dev/null; d=$((s*2)); sips -z $d $d app/icons/icon-1024.png --out "$T/i.iconset/icon_${s}x$s@2x.png" >/dev/null; done
A="$T/a.app/Contents"; mkdir -p "$A/MacOS" "$A/Resources"; iconutil -c icns "$T/i.iconset" -o "$A/Resources/icon.icns"; cp "$T/Nadeloehr" "$A/MacOS/"; cp -R app "$A/Resources/app"
cat > "$A/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>CFBundleName</key><string>Nadelöhr</string><key>CFBundleDisplayName</key><string>Nadelöhr</string><key>CFBundleIdentifier</key><string>app.nadeloehr.mac</string><key>CFBundleExecutable</key><string>Nadeloehr</string><key>CFBundleIconFile</key><string>icon</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>1.0</string><key>CFBundleVersion</key><string>1</string><key>LSMinimumSystemVersion</key><string>13.0</string><key>NSHighResolutionCapable</key><true/></dict></plist>
P
codesign --force --deep -s - "$T/a.app" 2>/dev/null; rm -rf "$Z"; mv "$T/a.app" "$Z"; rm -rf "$T"; echo "fertig: $Z"
