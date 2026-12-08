#!/bin/bash
set -eo pipefail
cd /private/tmp/lp26-pass29s.UQQUq0/probe
for i in {1..80}; do test ! -f placement-done || break; sleep 1; done
test -f placement-done
for mode in light held-light; do
 p="$PWD/trace-$mode.jsonl"; : > "$p"
 args=(); [[ $mode == held* ]] && args+=(--held)
 open -n "$PWD/ControlTrace.app" --args "${args[@]}" "$p"
 pid=""
 for i in {1..20}; do pid=$(pgrep -f "^$PWD/ControlTrace.app/Contents/MacOS/ControlTrace" | head -1 || true); test -z "$pid" || break;sleep .2;done
 test -n "$pid"
 /usr/bin/lldb -b -p "$pid" -o "command script import $PWD/observe_${mode//-/_}.py" -o 'process detach' -o quit > "$PWD/trace-$mode.log" 2>&1
 # Never repeat a failed attachment or a denied operation.
 grep -q PASS28C_TRACE "$PWD/trace-$mode.log" || exit 1
 for i in {1..100}; do kill -0 "$pid" 2>/dev/null || break; sleep .2; done
 test -f "$p"; grep -q '"kind":"done"' "$p"
done
echo COMPLETE > trace-done
