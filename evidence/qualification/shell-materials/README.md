# Target-locked shell material observations

Target: macOS 26.5.1 (25F80), Apple M2. Twelve 264-byte central background bindings, 111 verified copy/mapped/encoder joins, and ten Dock geometry controls. The receipt includes source-to-binding identity, the observed layer graph, UUIDs and static app callsites. Native code is invoked only in an owned non-visible process with synthetic gray content. No desktop imagery, system font files, application artwork or live notification contents are recorded.

The tested native variant selections are notificationCenter (normal/subdued), dock medium, widgets (normal/subdued) and Spotlight's Regular large, adaptive false, excludingShadow, disabled interaction and contentLensing true. Each is recorded in light and dark. The Dock scalar observations span both orientations and multiple thicknesses; the actual Dock geometry and magnification law are not identified. The trace selects zero SDF-offset rows and compares their distinctive inner-refraction word with the corresponding CAFilter. The other joined rows remain in the receipt, not misidentified as the central profile.

## Reproduction

The probe is research-only and target-specific; private symbols and the ARM64 calling convention are not stable APIs. Do not attach to system services, change SIP, or execute on a mismatched build.

```sh
test "$(sw_vers -buildVersion)" = 25F80
clang -c Call.s -o /tmp/lp26-shell-call.o
clang -fobjc-arc -c Filter.m -o /tmp/lp26-shell-filter.o
swiftc -Onone Graph.swift /tmp/lp26-shell-call.o /tmp/lp26-shell-filter.o -o /tmp/graph
lldb --batch -o 'breakpoint set -n "$s5graph6markeryyF"' \
  -o 'run regular 844 577 24 dark 2 0 1 1 1' \
  -o "command script import $(pwd)/trace.py" /tmp/graph
```

The probe source is the capture code with the exploratory enum-dump path removed and argument/build guards added. Binding payloads are immutable in the receipt. The portable runtime decodes exact native words, normalizes only inactive infinite lanes, and substitutes the host logical source extent for the native capture map. The fixed-source pyramid is an explicit portable source adapter; no native private backdrop producer or adaptive feedback law is inferred. Captured widget material variants are real; focus-to-variant routing is portable. Native foreground SDF masks and timing curves are not established by these background bindings.
