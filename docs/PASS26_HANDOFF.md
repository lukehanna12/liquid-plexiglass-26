# Pass 26 | bounded owned hit and control-action evidence

**Research gate: not closed.** Parent main: 991fc5be0b86b4d3f1b5daa8c2dcb112c1415e35. Target macOS 26.5.1 / 25F80 / Apple M2/G14G. Oracle reference checkout: db696c3a43f0d1284103e4059c1cfe01ef7ca484. Immutable 116-operation baseline and prior proof obligations unchanged.

## Actual observations and independent replay

- Owned invisible, inactive, non-key AppKit windows; backing scale 2, no view first responder. Nine public layouts each in discovery and held-out configurations, each repeated in a new process. 36 scenes, 180 declared geometry nodes, 540 conversion basis points, 17,568 hit queries and 34,056 local-coordinate components including repeats. 8,784 distinct queries and 17,028 coordinate components independently replayed in JS and Rust. Zero residuals in the qualified corpus.
- Logical frame/bounds conversion (translation, positive axis scaling, parent/child flips), edge inclusion, parent pruning and reverse sibling priority; hidden child exclusion; disabled NSButton retains geometric hit ownership; full-size NSGlassEffectView/container content forwarding in tested layouts. Explicit rectangles only; not pixel-derived or optical shape inference.
- 160 actual constructed NSEvents passed to public sendEvent on the owned invisible windows; **zero responder callbacks**. Negative result retained, not evidence of physical input ordering or native cancellation. No retry via system injection, global hooks or activation bypass.
- Separate visible, non-key inactive owned SwiftUI host: enabled public NSControl target-action calls for switch, slider and segmented picker. 52 attempts including independent repeats, 36 sent, 32 binding joins, 128 override/leaf checkpoints, 360 before/after state fields; eight same-value switch/picker binding joins and four same-value slider suppressions. Sixteen missing SwiftUI button action sources, not a disabled-button delivery result. Native binding animation nil, disablesAnimations false; known explicit authored implicit/override paths. No root callback observed; repeat visit nil root supplied for deterministic replay, not claimed as recovered private state or scheduler. Zero admitted residuals.
- Raw receipts: evidence/qualification/native-event-v1 and evidence/qualification/native-control-action-v1. Both include Swift probe, repeated gzip JSONL, deterministic replay TSV and source-bound receipt. Python verifiers independently derive declared layouts and action sequences; Rust/JS replay without native code or platform dependency.

## Interface

New additive nativeOwnedViewHitTest / owned_view_hit_test and nativeOwnedControlAction / owned_control_action, root and controls subpath exports. Explicit logical frame, bounds, ordered children, flip, hidden and full-content wrapper; no resolution or pixel grid. Programmatic control reducer takes supplied action ID, kind, previous/requested values, enabled state; nil binding handoff only where observed. Existing resolvedAnimationTraversal composes the supplied transaction visit and modifiers; no inferred scheduling. Defaults, existing shaders, authored extensions and private release gates unchanged.

## Ledger and next pass

event-hit-test portable to bounded-native; event-dispatch open; env-platform and time-transaction remain bounded-native. No new inventory operations; zero baseline uncertainties eliminated, no new native proofs. Do not infer an event-dispatch proof from direct hitTest or target-action calls. Positive active/key/focus, actual hardware event identities, hover/enter/exit, capture, drag-out/in cancellation, keyboard/accessibility, gestures, repeat/concurrent input, arbitrary rotated/nonrectangular/private SwiftUI hit ownership, and event-to-private-transaction scheduling remain unresolved. Pass 27 should consume only explicit supported inputs, not infer these missing sources.

## Reproduction

On authorized target, compile the two retained Swift probes separately and run discovery and held-out configurations as in source; use owned windows only. Portable receipt verification: python3 native/event-v1/verify.py and python3 native/event-v1/verify-actions.py. Independent JS and Rust tests are in tests/native-owned-*.test.mjs and tests/native_owned_*.rs. Physical optical checks remain existing downstream GPU regression, not native event qualification.
