#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]] || { echo 'Requires target Mac'; exit 1; }
[[ "$(sw_vers -buildVersion)" == 25F80 ]] || { echo 'Build mismatch'; exit 1; }
root="$PWD/benchmark-output/capture"
python3 scripts/fixtures.py prepare --output "$root"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
xcrun swiftc -O native/OffscreenCapture.swift -o "$work/probe" -framework AppKit -framework SwiftUI -framework Metal -framework QuartzCore
"$work/probe" "$root" "$root/native-offscreen-a"
"$work/probe" "$root" "$root/native-offscreen-b"
node scripts/offscreen-reference-check.mjs
