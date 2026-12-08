#!/bin/bash
set -eo pipefail
cd /private/tmp/lp26-pass29s.UQQUq0/probe
for i in {1..120}; do test ! -f events-done || break; sleep 1; done
test -f events-done
exec ./run-swiftmenu.sh
