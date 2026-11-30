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

## Vibrancy graph replay

The same twelve graph captures each contain one CASDFLayer vibrantColorMatrix filter with an exact 80-byte color matrix, clamp 1 and null backdrop-aware and preserve-hue flags. The words in `vibrancy.txt` are a direct extraction from the existing receipt. Six distinct matrices occur across the twelve profiles. The explicit host API requires coverage, sampled premultiplied color, destination and preserve-hue policy. The original graph bytes and null flags are retained; the portable evaluator does not invent a private mask or layer order.

An owned AppKit symbol-to-PDF control produced embedded raster images for chevron.left, magnifyingglass and ellipsis. No raster, font or extracted icon artwork was integrated. Native symbol geometry therefore remains unresolved. The target-native GPU qualification covers the captured matrices via the continuous algebra, not the native compositor's output.

## Integrated foreground and original source maps

The captured graph matrices are now directly usable as explicit shell-frame foreground bindings. The portable layer order and host-selected original vector or analytic mask are evaluated at final logical samples. The caller must supply the actual source, source rectangle, LOD, opacity and hue policy. There is no automatic private mask selector. `nativeShellCapturedBinding` / `ShellMaterial::captured_binding` preserve the original native displacement map and normalize only the same inactive singular operands; the default host mapping remains separate. Observed logical capture bounds and backdrop scale are exposed as evidence, not as an inferred capture extent. The twelve original-map controls exercise half and BGRA8 sampling with synthetic source data. See the supplemental hardware receipt for the source-bound parity record.
