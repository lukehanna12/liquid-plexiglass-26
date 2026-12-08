#!/bin/bash
set -eo pipefail
cd /private/tmp/lp26-pass29s.UQQUq0/probe
for i in {1..120}; do test ! -f trace-marked-done || break; pgrep -f '^/bin/bash ./run-marked.sh$' >/dev/null || break;sleep 1;done
# No competing owned window probe.
test -z "$(pgrep -f '^/private/tmp/lp26-pass29s.UQQUq0/probe/ControlTrace.app/Contents/MacOS/ControlTrace' || true)"
exec ./run-toolbar.sh
