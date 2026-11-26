#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]] || { echo 'Requires target Mac'; exit 1; }
[[ "$(sw_vers -buildVersion)" == 25F80 ]] || { echo 'Build mismatch: do not pool other OS builds'; exit 1; }
root="$PWD/benchmark-output/capture"
python3 scripts/fixtures.py prepare --output "$root"
xcrun swiftc -O native/Capture.swift -o "$root/native-capture" -framework AppKit -framework SwiftUI -framework Metal -framework QuartzCore
"$root/native-capture" "$root"
