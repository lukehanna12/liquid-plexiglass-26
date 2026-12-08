#!/bin/bash
set -eo pipefail
cd /private/tmp/lp26-pass29s.UQQUq0/probe
for mode in light held-light; do
 p="$PWD/trace-marked-$mode.jsonl"; : > "$p"
 args=(); [[ $mode == held* ]] && args+=(--held)
 open -n "$PWD/ControlTrace.app" --args "${args[@]}" "$p"
 pid=""
 for i in {1..20}; do
  pid=$(ps -axo pid=,command= | awk -v exe="$PWD/ControlTrace.app/Contents/MacOS/ControlTrace" -v p="$p" 'index($0,exe)&&$NF==p&&$2==exe{print $1}')
  test -z "$pid" || break;sleep .2
 done
 [[ "$pid" =~ ^[0-9]+$ ]] || exit 1
 /usr/bin/lldb -b -p "$pid" -o "command script import $PWD/observe_marked_${mode//-/_}.py" -o 'process detach' -o quit > "$PWD/trace-marked-$mode.log" 2>&1
 grep -q '"complete":true' "$PWD/trace-marked-$mode.log" || exit 1
 for i in {1..100}; do kill -0 "$pid" 2>/dev/null || break; sleep .2; done
 grep -q '"kind":"done"' "$p"
done
echo COMPLETE > trace-marked-done
