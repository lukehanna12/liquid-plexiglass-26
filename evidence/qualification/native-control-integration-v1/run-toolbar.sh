#!/bin/bash
set -eo pipefail
cd /private/tmp/lp26-pass29s.UQQUq0/probe
for mode in light dark held-light held-dark; do
 args=(); [[ $mode == *held* ]] && args+=(--held); [[ $mode == *dark* ]] && args+=(--dark)
 p="$PWD/toolbar-$mode.jsonl"; : > "$p"
 open -W -n "$PWD/ToolbarStrengthening.app" --args "${args[@]}" "$p"
done
echo COMPLETE > toolbar-done
