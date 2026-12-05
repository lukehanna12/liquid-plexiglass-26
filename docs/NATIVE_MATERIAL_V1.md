# Pass 15 | Bounded native material scalar and blur chain

Target: macOS 26.5.1 (25F80), Apple M2/G14G. Starting LP26 commit
93d2f0ca3f7f58819e7a3213a37277526bce83ae; retained Oracle commit
db696c3a43f0d1284103e4059c1cfe01ef7ca484. The initial program baseline
936ababa373de668715eb2c0b51d098665565010 and immutable 116-operation
ledger are unchanged. No new operation or proof classification is admitted.

## Observations and causal scope

- 68 discovery and 56 independently ordered held-out fresh AppKit descriptors
  in owned hidden, non-key windows. Both styles and appearances, tint/corner
  variation, fractional/asymmetric dimensions, signed origins, 16 negative
  size inputs standardized by AppKit and eight empty model descriptors.
  An empty model descriptor is not evidence of a nonempty capture.
- 32 new mounted non-key inactive SwiftUI cases with 48 elements, display
  scales 0.8–3.5, tint, enabled/interactive descriptors, layout direction
  and bold environment. The named CASDFLayer and its actual element bounds
  provide the group min/max short dimensions. Twelve groups distinguish
  retained Double extrema from a Float32-narrowed candidate. This is not a
  general public layout producer or an interactive-event proof.
- Replayed 241 retained active container observations (216 single-size,
  25 pair-size) and 22 retained reactivation endpoints. No new key-window
  active experiment, no fractional-scale active experiment, and no retry
  or alternative path around the blocked analysis.
- 12 new owned offscreen AppKit traces from public style/geometry through
  DesignLibrary's returned Double radius, SDFStyle +152 (twice the radius),
  the Float32 group radius/other operands, ordinary capture/cache copy,
  caller transform, integer helper inputs, mip count/level, same Surface
  flag and selected scale, CPU factor/product, mapped copy and encoder
  binding. Both cases of actual Surface bit 7 occur. Six held-out cases
  directly read the copied integer bounds and global gate (all zero).
  Five actual nonidentity affine readbacks; seven requested affines were
  not realized and are retained as such. One discovery radius post-write
  checkpoint is absent; its later caller reads the correct word. The
  complete radius post-write join count is 11, the ordinary cache/word
  join count is 12. Same-thread/cache/group/surface identities and 36
  full 264-byte mapped-to-encoder equalities are verified within each
  observed lifetime, not across runs. No actual native source resource
  identity or capture-time join.

Raw probe sources, stimuli, logs, model graphs and hash manifest are in
native/material-v1 and evidence/qualification/native-material-v1.
Trace UUIDs and caller/helper/writer bodies and instruction windows are
checked against retained evidence. Discovery global gate is an explicit
ordinary candidate, not a direct read. Independent Python replay validates
the bytes without using the library implementation; Rust and JS consume the
same independent fixtures. No live debugger or process is required for replay.

## Resolved scalar implementation

The opt-in nativeMaterialScalars / native_material_scalars exposes 37
numeric and two Boolean fields, including geometry-dependent and blur
gradient/opacity lanes, exact in 431 observations (15,947 numeric words,
862 Boolean fields). Material profile, extrema and scale are explicit.
The fresh inactive AppKit route standardizes the rectangle and selects its
observed material descriptor/layer scale, separate from mounted container
or standalone snapped content dimensions. Active admission is restricted
to the retained 2x display route and min/max range 8..200. Inactive
arithmetic admits resolved 0..380 and explicit display scale 0.625..6.25
(the earlier standalone mounted domain plus these observations); not every
cross-product of the inputs is a native observation.

Let d be the appropriate explicit short-dimension extremum (max for blur).
The inactive radius uses the existing bounded Regular 2..4 and Clear 5..10
interpolations. For active Regular, t=clamp((max-48)/112,0,1), radius
= 4/3 + (4-4/3)*t, in that order, in Double. Active Clear radius is 1.
Shadow opacity starts at Float32 .25 and adds the separately rounded
product of the Float32 endpoint difference and Float32(1-t).
SDR shadow opacity is Float32(.08 + Float32(Float32(.16)*Float32(t))),
with .08 represented as Float32. Bleed opacity uses Float32 endpoint times
Float32(clamp((max-64)/96,0,1)); the >64 gate for active Regular blur
radii remains a separate comparison. These are exact arithmetic candidates
on the finite retained domain, not unrestricted private instruction or
branch-reachability proofs. Ten distinct active clamp values are retained
in the receipt; do not infer adaptive clamp, color matrices or headroom
selection from size/style alone.

## Blur ABI and consumer

nativeMaterialBlurChain / native_material_blur_chain composes the ordinary
explicit input chain; physical radius is Double, group words Float32,
the pre-mip cache word is Float32 widened for the Double affine product,
then narrowed. The actual helper dimensions and global gate are supplied.
Other radius is a distinct positive Float32 operand on this ordinary
(non-bypass) route; alternate pre-mipmap scale and render affine may be
supplied independently rather than silently equating them. Bit 7 halves
the Float32 selected scale. The CPU uniform word has two distinct Float32
products: factor=Float32(Float32(transform*selected)*Float32(1.6)),
word=Float32(Float32(radius)*factor). Raw word is not physical radius.
nativeBindMaterialBlurWord changes only the four bytes at offset 40 (224
layout) or 88 (264/272 layout) in an explicit template, preserving every
other float, half, prefix and opaque byte. Only 264 is newly traced.

Clear's 18 actual 264-byte bindings contain +Inf inverse bleed height
with zero amount and opacity. The JS and Rust resolved decoders now admit
this specific dead lane, mapping it to an inert positive height in the
consumer while preserving the source bytes; nonzero active opacity still
rejects it. This does not normalize arbitrary active nonfinite input.
The independent WGSL test covers the explicit Float32 multiplication
boundary (not a Double-affine WGSL emulation). Physical Apple Metal-3
non-fallback: 72 exact binary32 lanes, all 36 encoder templates,
24 synthetic-source AIR CPU/GPU frames, 4,608 channels, max difference
5.960464477539063e-8. The final runtime renderer remains continuous and
resolution independent; no native texture or compositor equality follows.

## Explicit non-closure and next dependencies

LG-P-SCALARS remains OPEN; all five targeted operations remain bounded.
Pass 14's 90 residual fields in 26 groups are isolated, not waived: 80
temporal extrema fields (remove/insert/reorder) and 10 insertion min/phase
fields. Another 48 nonempty group observations remain unresolved. A
settled current rectangle cannot determine the historical material state.
No output-derived substitution for a native producer is used. The
alternate cache writers (including nonzero reciprocal, mesh reset,
failure/constructor and emit_filter out-scale), unrestricted selector
and radius-5 regime, integer capture crop/allocation, actual resource
identity and timing, interaction/activation transitions and adaptive
material/clamp/color inputs remain dependencies. Preserve the active
fractional-scale restriction. Subsequent work should use permitted
independent observations only, not reroute the blocked diagnostic.
