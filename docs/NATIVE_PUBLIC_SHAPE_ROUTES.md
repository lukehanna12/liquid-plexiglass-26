# Pass 07 | Public shape routes and live radius selection

Target: macOS 26.5.1 / 25F80 / Apple M2/G14G. Parent:
adc3b94ccb8fe6064dacf360195329f18dbd1739.

## Reused evidence and boundaries

The 663 original mounted shape graphs and their 5,967 exact element
fields, 5,967 optical fields, 558 actual corner-curve reads, 20 owned
content-image metadata observations and 30 nil-content controls are
unchanged. Pass 04B's finite public vertex narrowing and Pass 05/06's
public affine/rectangle proofs stay within their stated boundaries.
The actual private transform, bounds source and external clip remain
unresolved. No quarantined Pass 05 operations were retried.

The retained 2,932-byte emit_sdf_bounds_internal body, two static
corner floors, eight earlier CPU-to-binding joins (including
mode 5 after a private diagnostic intervention), and 24 repeated
materializer register joins retain their original scopes. The
60,000-case independent descriptor arithmetic replay passed again.

## New public model-layer observations

Three batches of 84 discovery, 280 matched and 280 held-out cases,
each independently repeated byte-identically, qualify 644 inactive
owned mounted contexts across 14 explicit shape constructions.
Six native display-scale values, LTR/RTL, both material styles,
positive, zero and tiny layout sizes, capped and below-cap radii,
and a rectangular clip wrapper are varied. The 140 matched
clip/no-clip pairs have identical selected model-element fields
and backdrop bounds; this does not prove the external clip call.

From the actual resolved backdrop model bounds, 5,796 binary64
element fields replay exactly; curve, mode, contentsScale and
metadata also match. There are 460 bounds-backed and 184
content-backed cases, 182 and 72 respectively with zero minimum
source extent. All 184 content-image metadata reads are exact and
all 460 bounds-backed elements have nil contents. Content-backed
includes 46 equal-radius uneven shapes and both continuous and
circular asymmetric uneven shapes. 184 cases wrap a built-in path
in a custom Shape; the specific delegated rectangle, circle,
continuous rounded rectangle and capsule preserve their observed
bounds-backed route. This is not an arbitrary Path classifier.

The model distinguishes a zero requested continuous rounded
rectangle (circular curve) from a positive requested continuous
rounded rectangle whose resolved dimensions collapse (continuous
curve). A collapsed capsule instead has a circular curve.
A content-backed element expands the resolved Float32 rect by
eight logical points on each side, taking floor/ceil separately.
Even at zero extent it may retain a 16x16 element and 32x32 image
(29 cases). The content distance is negative clamp of the style's
inner-height expression to [2,20], not simply the unclamped
filter height: 72 floor and seven cap cases. Content scale is 2
and the image metadata is 10 bits/component, 32 bits/pixel,
4 bytes per pixel row, alphaInfo 6, sRGB; this is not a backdrop
capture, texture allocation, native SDF pixels or viewport density.

The additive nativePublicMountedShapeRoute / native_public_mounted_shape_route
API takes an explicit admitted family, material style, resolved
backdrop model bounds and requested radius, returning model-layer
state and optional image metadata only. The prior positive-size
mounted API remains compatible. No native raster cache is shipped.
Invalid sizes, nonfinite or exhausted transport fail closed.

## Actual native public-to-private finite branch

Two separately reproduced owned inactive CARenderer processes per
case cover 29 explicit SwiftUI cases and seven default SwiftUI /
AppKit cases, 72 processes in total. The public fixtures use no
private descriptor mutation. In 56 completed same-thread occurrences,
the executed register checkpoint chain establishes:

- masked shape word after the descriptor load and AND 3 (0x308);
- descriptor presence at 0x350, exact raw Float32 radius bits after
  the load at 0x354 (0x358);
- actual cache flag byte after load (0x378 or 0x3ec) and indirect
  pointer presence at 0x3f8, without following the data pointer;
- selected materializer input at 0x4b0 (mode 4), or 0x52c (mode 5),
  followed by the materialized four lanes and extent at 0x588.

All positive joins select the descriptor-present, cache-clear
(byte 0), indirect-absent branch, mode 4. Twenty-six circular
(mask 0) and thirty continuous (mask 1) joins match. Twelve raw
words are zero, two are the actual binary32 narrowing of .001
(0x3a83126f), fourteen select the native 0x3c23d70a floor and
42 are above it. The source radius word equals the independently
predicted public radius narrowed to Float32 in this admitted
domain: zero for rectangle, half minimum resolved dimension for
circle and capsule (including the default SwiftUI shape), or
min(request, half minimum dimension) for rounded rectangle.
AppKit default getter is 8 in two cases, with raw word 0x41000000.
AppKit explicit getter can exceed the half-extent, but the
actual model and raw descriptor are capped in the observed cases.
A fractional circle yields 0x414ccccd, the actual Float32 narrowing
of the resolved 12.799999999999997 radius. The pre/post trace
matches all 224 Float32 materialization lanes and 56 binary64
extents via independent Python, JS and Rust arithmetic. Native
half extents and materializer scale are captured inputs, not
predicted from public bounds. The two native processes per case
have identical complete retained trace and model values.

The new nativePublicAnalyticRadiusCandidate /
native_public_analytic_radius_candidate produces only the candidate
raw numeric radius word and masked shape word for a positive-size
bounds-backed admitted public family. No cache/indirect presence
is synthesized. Consumers must establish actual private branch
presence and supply native bounds/clip/scale operands independently.
Content-backed and collapsed cases return no candidate; sixteen
owned-process negative controls (seven content-backed and one
collapsed case, each repeated) had no completed materializer join.
This is not proof of absence of native descriptors or rendering.

The actual automatic sentinel 0x7fe00000, null descriptors,
cache-set branch, indirect corners and mode 5 remain unresolved
as public producers. Retained instruction proofs and prior
diagnostic mode-5 materializer evidence remain valid, but these
cannot be inferred from a public capsule, radius getter or
uneven shape. No full descriptor bytes, private pointer identity,
writer chain or final shader argument/resource/draw lineage is
claimed from the new register-only witness. No active-window
capture, forbidden operation or blocked verifier was attempted.

## Handoff

The original scalar-radius-selection and shape-word-and-cache-dispatch
nodes advance from instruction-derived to bounded-native: actual
live scalar inputs/results and the actual masked word/cache-clear
dispatch are now available. Radius-source remains open because
the unrestricted writer and alternative source presence branches
are unestablished. Corner-mode-selection and shape-materialization
remain bounded-native, now strengthened with 56 public mode-4 joins.
No native-proof closure, immutable baseline changes, new ledger
operation, Oracle obligation change, default rendering change or
authored extension change.

Portable replays:
python3 native/radius/verify.py; python3 native/radius/verify_materializer.py;
node --test tests/native-public-shape-routes.test.mjs;
cargo test --test native_public_shape_routes. On target, --live
reproduces the model corpus; verify_materializer.py --live-smoke
rechecks five public controls twice, while --live rechecks all
36 cases twice. The smoke subset is separately scoped. Hosted
portable workflow includes both source-bound verifiers.
