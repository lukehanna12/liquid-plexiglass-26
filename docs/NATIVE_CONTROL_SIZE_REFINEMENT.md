# Native control size refinement (successor to Pass 35)

This is a bounded implementation improvement, not a new native-equivalence certification or a replacement for the frozen Pass 35 audit.

## Evidence

On macOS 26.5.1 (25F80), arm64, SwitchSizeProbe.m produced 32 NSSwitch model-layer graph observations spanning four size classes, both appearances, both directions and both values. The process did not establish active/key-window status. The retained active SwiftUI integration graphs independently confirm the small and large wrapped-switch resting geometry and the small and large segmented/dropdown radii. The 64 retained slider declaration observations constrain nominal track and thumb dimensions (physical 2x rounding remains the explicit AppKit route).

| Track size | Switch resting thumb | Center travel |
| --- | --- | --- |
| 36 x 16 | 21 x 13 | 12 |
| 44 x 20 | 26 x 16 | 14 |
| 54 x 24 | 32 x 20 | 18 |
| 64 x 28 | 38 x 24 | 22 |

| Slider height | Nominal thumb width | Track height |
| --- | --- | --- |
| 12 | 16 | 4 |
| 14 | 18 | 4 |
| 16 | 20 | 6 |
| 20 | 24 | 6 |

Ordinary segmented/dropdown height 28 uses radius 14 (previously 7). Segmented dividers at heights 20 and 28 are one point wide, radius 0.5, with respective vertical offsets/heights of 4/12 and 5/18. Absolute divider x placement still follows the selected logical or explicit item geometry rather than a newly recovered native allocator. Existing lift increments and arbitrary-size projections remain projections; no additional native animation, shadow, material, label, or framebuffer equivalence is claimed. No change to standalone button rendering is justified by this geometry evidence.

## Validation

- New JS tests compare raw model observations (32 switch, 64 slider, 12 retained active integration baseline cases).
- Targeted JS control suite: 28 tests passed.
- Rust native control suite: 9 tests passed.
- Existing Rust/JS control parity: 154 rendered frames, 7392 channels, 129 timing cases, maximum absolute difference 9.801044298374251e-8. That parity corpus is not a native framebuffer comparison.
- Pass 35 source-pinned audit remains unchanged. A successor audit/release qualification is required before merging or publishing; this branch is not the published package.
