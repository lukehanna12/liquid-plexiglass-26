# Pass 14: mounted container topology and resolved ownership

Target: macOS 26.5.1 (25F80), Apple M2/G14G. Starting LP26 commit
1836f3b676c0b12c2960d997e4c8d2b109cd45f8; Oracle
db696c3a43f0d1284103e4059c1cfe01ef7ca484.

## Evidence and independent replay

Ten owned, mounted SwiftUI captures in a non-key visible window cover dark and
light, discovery, independent held-out size/layout controls, confirmation of the
inactive blur relation, extended mutation histories, and independent mixed-style order/replacement controls. The raw compressed
model and presentation graphs, exact public stimuli, two probe sources and
independent Python replay are under evidence/qualification/native-container-v1
and native/container-v1. Each capture has a raw SHA-256; the manifest also binds
the compressed bytes, receipts and replay fixtures. Weak object tokens are local
to one process and do not retain native layer objects.

* 728 frames, 956 named filter-to-direct-SDF source joins, 956 model bounds and
  956 presentation bounds joins, 1,918 realized element observations, eight
  empty groups. Every source uses the observed CASDFOutputEffect with ordered
  bounds-mode union children and non-merged elements.
* 286 static/settled input plans (618 elements) and 146 history plans
  (434 elements) replay the grouped shape, ordered child bounds, radius, and
  first current member's union material ownership. 54 visible and 32 all-hidden
  gradient masks are distinguished, not counted as extra material owners.
* Separation controls show a single shared eligible backdrop even far beyond
  spacing; spacing is the observed source smoothness, not a membership cutoff.
  The older portable proximity query is not changed.
* Separate namespace keys distinguish equal effect IDs and explicit union IDs.
  Insertions append new registered elements even when inserted at the front or
  middle of public traversal. Surviving named elements keep their prior order
  on public reordering, movement, removal and equal-position controls.
  Reversing explicit union members changes first current material owner without
  reversing retained union order. Mixed ten-member reverse controls preserve
  per-style element order. Additional mixed-style controls flip group order
  with the current first style without changing retained per-style element
  tokens. Nonanimated identity replacement removes the old logical key and
  appends the new one, even when native layer slots are reused. Animated
  reorder/replacement can recreate layers; the caller-resolved replacement
  policy is not an automatic transaction selector. Equal union keys still
  separate Regular and Clear. Geometry alone is insufficient to recover identity.
* Explicit observed group/source/element generations replay all 728 frames:
  382 group creation and 368 removal observations, 574 retained groups; 684
  element creations, 658 removals and 1,234 retained elements. These counts
  include initial admissions and exclude synthetic process-end removals.
  No retained model token transferred to a different parent/source in these
  traces. Group recreation occurs on removal and identity replacement; an
  arbitrary private native lifetime allocator is not inferred.

## Resolved material profile

For the bounded inactive profile, let lo/hi be explicit short-dimension extrema
and p the supplied material phase. Blur radius before phase is
2 + 2 clamp((hi-48)/112,0,1) for Regular and
5 + 5 clamp((hi-48)/72,0,1) for Clear. The observed 18 scalar fields use the
previous min/max relation except the inactive outer, shadow/bleed blur and
opacity, vibrancy, SDR shadow, and blur-distance fields that are zero.
The explicit inactive phase multiplies the field values, not the dimensions.
The active profile is admitted only at phase 1; active transition arithmetic
is not inferred here. The new
1..200 point scalar domain includes separate tiny-size controls. This is
separate from the prior active profile and not an environment selector.

Using independently derived eligible style and actual realized geometry
extrema plus observed inputFaceOpacity, 874 of 900 candidate group observations
match all 18 fields within 1e-6. 16,110 fields match; 90 differ in 26 groups.
48 nonempty groups are outside the admitted candidate domain. The initial
unphased receipt is preserved; the phase explains its held-out insertion
residuals, but does not resolve the distinct material size selection during
removal, early insertion and some reorder histories. In particular a realized
hi=32 can coexist with the 24-point bleed/shadow field values. The residual
receipt retains actual and predicted values; it does not invert output fields
to manufacture a producer or assume settled geometry implies settled material.

## Implementation and bounds of claim

The opt-in JS and Rust container descriptors preserve logical geometry and
membership, original owner identity, current first-member union material,
and bounded retained-order replay. Simultaneous identity replacement with surviving peers is rejected by default;
the caller can explicitly select the observed nonanimated remove/append order.
Anonymous prior identities are rejected rather than guessed.
Logical style/scheme groups are not native object IDs. The resolved-group API
accepts independently provided generation identities, realized rectangles,
material extrema and phase. The ownership API compares supplied snapshots,
including creation/removal/order changes. Existing default rendering,
portable grouping, continuous union field arithmetic and authored extensions
are unchanged. The existing explicit AIR consumer can use the ordered
descriptor surfaces; that is portable CPU/WebGPU parity, not native compositor
equivalence. On the physical Apple Metal-3 non-fallback adapter, 1,888
continuous container channels matched within 1.7881393432617188e-7; 512
explicit AIR and 512 tint channels and 768 materialization phase channels
matched within 5.960464477539063e-8. The descriptor handoff exactly preserved
the prior CPU result; the 1e6 deep-zoom control passed. See physical-webgpu.json.

The four baseline container operations remain bounded-native. General group
registration/replacement, arbitrary active or interacting scenes, private
union selection/order and smoothing, automatic material selection/clock and
raw offscreen material handoff remain unproved. There are zero actual native
GPU source-resource or capture-time joins in this pass. Named model-layer
sources are not GPU allocations. No inaccessible native capture operation was
retried and no native pixel-equivalence claim is made. The next dependencies
are independently joined private writer/selector inputs, source lineage,
dynamic identity replacement and material extrema/phase production; retain
these residuals for the downstream material/compositor work.

Reproduce the portable qualification:

    python3 native/container-v1/verify.py
    node --test tests/native-container-v1.test.mjs
    cargo test --test native_container_v1
    node scripts/container-gpu-check.mjs

The owned probes and exact stimulus JSON are provided for authorized target
recapture. The committed corpus is immutable input for the default verifier;
--write is for deliberate, reviewed corpus/fixture regeneration only.
