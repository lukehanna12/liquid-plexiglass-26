# Native public geometry | Pass 04

Target: macOS 26.5.1 (25F80), Apple M2. The public SwiftUI Path and
CoreGraphics value APIs are observed independently of windows and native
glass internals. No private descriptor producer is inferred from a public
outline. The Pass 03 external OS-window input exclusion is unchanged.

## Public path controls

`nativePublicPath(shape, rect, radii, transform)` (Rust
`vector::native_public_path`) exposes original move, line, cubic, close
elements in logical coordinates. `nativePublicOutline` /
`native_public_outline` returns closed original-degree contours for the
existing independent CPU/GPU vector evaluator. Both are opt-in bounded
models; existing default native AIR material/field routes are unchanged.
Rect is [x,y,width,height]; affine is [a,b,c,d,tx,ty], mapping
(x,y) to (ax+cy+tx,bx+dy+ty). Uniform rounded corner radii are [rx,ry,0,0];
uneven corners are TL, TR, BR, BL in the observed LTR public path. The
capsule/circle/rectangle ignore radii. All inputs must be finite; reject
unrepresentable narrowed values and degenerate filled outlines. The raw
path producer can retain zero-length elements, signed/zero extents and
negative requested radii as in the modeled public route.

- Rectangle standardizes signed extents. Circle fits the smaller
  standardized dimension; the longer-axis offset starts at the supplied
  origin even for a negative longer extent. Circle/circular style uses
  cubic controls with observed coefficient 0.5522847498, not an exact
  mathematical circle. Uniform radius independently limits each axis to
  min(width,height)/2. Capsule radius is half the smaller extent.
- Uneven corners clamp to nonnegative, then limit opposing horizontal
  pairs simultaneously with min(ri,max(L/2,L-rj)), then vertical pairs
  using the horizontally limited radii. This differs from a single
  globally proportional CSS corner reduction.
- Continuous corners use three cubic segments per corner. For each axis
  radius r and neighboring radius n, extension e=min(K*r,L*r/(r+n)),
  K=Float32(1.528665). If r=0 all seven offsets are zero. Otherwise
  t=clamp((e/r-1)/(K-1),0,1); offsets are
  [e,r*mix(Float32(.96),Float32(1.08849),t),
  r*mix(Float32(.82),Float32(.868407),t),
  r*Float32(.631494),r*Float32(.372824),r*Float32(.16906),
  r*Float32(.0749114)]. Assemble the corresponding oriented x/y controls
  as in the independently implemented producers and Python model.
  This preserves distinct compression of the axes and does not substitute
  a superellipse or tessellation.
- Observations distinguish direct axis-aligned and nonaxis materialized
  routes (the latter includes Float32 geometry and affine narrowing),
  uneven paths also narrow public operands. Uniform zero/negative radius
  cases may produce a rectangle or degenerate cubic controls after
  materialization. No unobserved universal rounding order or tiny-shape
  threshold is asserted.

The opt-in filled outline removes the initial move/line split of the
right edge for rounded paths, closing directly along that edge. In
exact arithmetic the oriented collinear line integrals cancel even when
the initial split retraces part of the edge. This is a representation
change, not a new corner. Floating-point deviations from collinearity
are bounded numerical residuals, not an exact private material proof.
For any equal-topology pair of corresponding polynomial controls,
Bernstein weights are nonnegative and sum to one, so the maximum
control displacement bounds every corresponding curve point. The
Python verifier computes the L1 difference of exact binary64 rational
control values and rounds the bound outward. It therefore bounds the
Euclidean boundary Hausdorff distance for the matched paths and the
difference of their unsigned distances. Signed distance sign cannot
be certified inside that boundary tube or under unqualified topology
changes; normals need separate evidence and are not inferred from
control displacement.

## Retained observations

`evidence/qualification/native-public-geometry/receipt.json` binds
4,914 cases across seven discovery, limiting, affine and held-out
batches, including two independent 2,048-context seeds. Two fresh
owned processes per batch returned byte-identical raw paths and public
bounds. Matching element topology in 4,913 cases; 141,076 of 189,680
compared coordinate words are exact. 2,244 matching rows have every
coordinate word exact. Max observed outward L1 control bound normalized
by max absolute supplied rect component: 2.5059808971180857e-7. This
normalization is not a uniform relative-to-thin-extent error guarantee;
the individual per-case absolute bound is available from replay.
Native bounds are preserved, not claimed to be exactly reconstructed by
the public controls. Explicit counterexample: confirmation ID 1155,
transformed circular capsule with approximately 1.04e-10 width and
1.06e-7 height, native collapses to a point while model stays nonzero.
Do not silently force arbitrary small shapes to collapse. Retain the
seven previous mounted transformed triangle extent discrepancies
separately (see native-mounted-shape receipt).

`vector-receipt.json` binds a second owned public CGPath probe: 192
nested/disjoint simple line, quadratic and cubic cases, nine off-boundary
queries each, both winding rules, affine shear/reflection and scales
2^-15 through 2^15. All 3,456 fill decisions replay in independent Rust
and JS. No claim of native filled-boundary distance, Boolean
self-intersection topology, exact boundary containment, implicit open
subpath closure, or stroke expansion. Original curves stay continuous;
scale-relative solver padding, extreme area orientation normalization
and overflow-safe line projection improve portable continuous scale
handling without changing the normal-case line arithmetic. Tests
exercise rectangles at 2^-400 and 2^400 logical scales. The finite GPU
transport/solver remains distinct and can decline a query outside its
precision budget. No claim of arbitrary precision.

## Face, shadow and coverage

Public Path controls are not the private rational AIR SDF. Use the
existing independently recovered mode 4/5 operators with explicit
resolved prefix lanes, gradients and optical normal matrix, not a
public Euclidean contour gradient as a substitute for the optical
normal. Signed modes -4/-5 suppress the face, retain the shifted
shadow query, and do not consume unused normal operands. Existing
native-sdf-prefix tests cover these joins, asymmetric radii, blend
and normal matrices. Explicit coverage width remains an operand
of the retained continuous AIR operation. Final pixel quadrature
is a representation-preserving numerical integration of the continuous
field, not a native raster sample pattern. The native private producer,
actual finite GPU derivatives, shadow pass order, raster/AA policy,
other modes and pixel-equivalent output remain unqualified.

## Handoff

Passes 05–08 should start from retained original controls, corner
parameters, explicit native environment scale and affine, then join
them to mounted shape bounds, descriptor source selection and actual
private draw/coverage state independently. The collapsed-path witness
and mounted triangle residuals are mandatory regression inputs.
No baseline uncertainty is fully eliminated in this pass; no status
promotion, denominator change, optical shader change or authored
extension change. Full geometry closure is not established.

Run `python3 native/geometry/verify.py` for receipt integrity and
independent model replay; `--live` repeats both owned public probes.
Rust/JS tests consume the retained replay rows; the vector GPU suite
exercises generated shape contours. Existing native-mounted-shape and
SDF prefix/frame checks remain applicable.

## Pass 04B follow-up

[Public geometry refinement](NATIVE_PUBLIC_GEOMETRY_REFINEMENT.md) supersedes
the original tiny-collapse and seven triangle residuals within the retained
finite domains, without altering this historical receipt. It distinguishes
explicit finite path storage from continuous outlines and records the
remaining optimized/signed shape counterexamples.
