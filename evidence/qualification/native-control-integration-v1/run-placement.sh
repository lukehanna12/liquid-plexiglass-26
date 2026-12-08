#!/bin/bash
set -eo pipefail
cd /private/tmp/lp26-pass29s.UQQUq0/probe
for mode in light dark held-light held-dark; do
 p="$PWD/placement-$mode.jsonl"; : > "$p"
 open -W -n --stdout "$p" --stderr "$PWD/placement-$mode.err" "$PWD/MenuPlacement.app" --args "$mode"
done
echo COMPLETE > placement-done
