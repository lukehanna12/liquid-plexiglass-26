#!/bin/bash
set -eo pipefail
cd /private/tmp/lp26-pass29s.UQQUq0/probe
for mode in light dark held-light held-dark; do
 p="$PWD/intrinsic-$mode.jsonl"; : > "$p"
 open -W -n --stdout "$p" --stderr "$PWD/intrinsic-$mode.err" "$PWD/IntrinsicControls.app" --args "$mode"
done
echo COMPLETE > intrinsic-done
