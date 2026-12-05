# Pass 06 | Public rectangle projection and private bounds frontier

Target: macOS 26.5.1 / 25F80 / Apple M2. Parent:
827e017165503e95784994be5e5a298bac70044e. This is an additive
public value qualification, not recovery of the private SDF caller.

## Earlier dependencies

Pass 04B already resolved all seven of the one-Float32-step mounted
triangle discrepancies: narrow the content rect, form the three public
vertices, jointly compact each command, form extrema and extents before
the final Float32 content-bound narrowing. All 40 original transformed
triangles and 512 independent vertex/bounds controls match. Do not count
these again or replace the twice-projected AABB and local edge snapping
with the single public rectangle projection below. Pass 05's ordered
public affine point/concatenation and hierarchy observations remain
qualified; the quarantined private adapter/verifier was not retried.

## New owned public value observations

Six batches (512 discovery, 2,048 independent confirmation, exhaustive
6,561 boundary pairs from signed endpoints -1/8, 0, 1/8, 4,096 separately
seeded variable-scale edge confirmations, 1,024 fractional discovery,
3,072 fresh fractional confirmation) are captured twice with identical
process output on the pinned target. All 17,313 contexts match the
independent Python exact-rational FMA replay: 623,268 binary64 rectangle
words and 69,252 Boolean fields. The six input/native gzip pairs,
source hashes, exact receipt and cross-language replay are retained.
Rust and JS independently reproduce each observed public standardized
first rectangle, union, intersection, intersects flag, empty flag,
transformed first rectangle and transformed pair's union/intersection.
The other rectangle's projection is independently evaluated rather than
provided as a native private operand.

For finite signed sizes, standardize a negative extent by adding it to
the origin and taking its absolute value. Compute each lower endpoint
and upper endpoint separately. The public null intersection requires
an upper endpoint strictly below the maximum lower endpoint on either
axis. Equal endpoints instead produce a finite, zero-area intersection.
The public intersects flag is a distinct axis predicate: either the
two lower endpoints coincide, or each lower endpoint is strictly less
than the other upper endpoint; require both axes. The corpus contains
6,942 finite empty intersections, 4,723 finite intersections with a false
intersects flag, and 2,219 empty intersections with a true intersects
flag. Public union includes degenerate finite rectangles in its extrema.
This differs from the instruction-derived private union's empty
rectangle omission. Public inset collapse returns CGRect.null when a
dimension becomes negative; the resolved private expansion can return a
zero-size face while retaining its shifted origin.

A public CGRect.applying projects all four standardized corners. The
point arithmetic is exactly the Pass 05 order:
fma(a,x,c*y)+tx, fma(b,x,d*y)+ty. Take extrema, then subtract lower
from upper. In the original fractional batch, the unfused point
candidate disagrees in 621/1,024 transformed rects, 591/1,024
transformed unions and 506/1,024 transformed intersections. The fused
model eliminates all these discrepancies, including all 3,072
independent fractional confirmation contexts. Do not infer arbitrary
matrix composition or polygon clipping from AABB equality.

The additive nativePublicRectRelations/native_public_rect_relations and
nativePublicRectTransform/native_public_rect_transform functions expose
explicit same-space finite rectangle values. Null is transported as
null/None, not an infinite numeric rectangle. Invalid, nonfinite,
infinite-sentinel or exhausted endpoints fail closed. Extreme magnitude,
signed-zero, arbitrary native special CGRect values and all reachable
inputs are not formally exhausted. No display density enters these
functions and they do not replace continuous paths, SDF fields, native
scissor or the default renderer.

## Coordinate and private-caller boundary

- Public local bounds: signed rect and original logical path geometry.
- Public destination/root bounds: caller-supplied affine and AABB; retain
  hierarchy and actual clipping boundary instead of flattening through it.
- Private descriptor and override rectangles: require actual source
  identity and flags, not the public AABB alone.
- Face/shifted/union rectangles: current resolved SDF Float32 offset
  and outset arithmetic, applied to explicit source in its own space.
- Backdrop source/texture and target scissor: distinct coordinate domains;
  do not substitute viewport density or public intersection for the actual
  external clipping call. Accepted/rejected and clipped rect remain
  caller-provided. A public finite intersection can be empty or have a
  false intersects flag; neither implies native private clip acceptance.
  Retain pre-clip expanded face dimensions for half extents, not union or
  clipped dimensions.

The retained private descriptor flags, rectangle expansion/union,
scissor and half-extent instruction-derived arithmetic are unchanged.
Independent C/JS/Rust finite replays remain applicable. New regression
controls distinguish public degenerate union from the private
empty-face omission and show that a finite public zero-area
intersection is not an accepted positive scissor.

## Handoff

All six primary ledger statuses remain unchanged. The public geometry
subdomain is strengthened, but no new private caller-to-result join was
established: face/shadow/union source and offset/outset producers,
actual layer override/alternate flags, the external clip at 0x26c and
its target coordinate selection, actual clip acceptance/empty rules
and nonidentity private execution remain open. No new private branch,
active-window capture, GPU resource or display lineage is inferred.
The Pass 05 blocked verifier correction is not retried or bypassed.
No denominator, closure criterion, default optical route or authored
extension changes.

Replay: python3 native/bounds/verify.py (add --live for two repeated
owned public recaptures on the pinned target); node --test
tests/native-public-rectangles.test.mjs; cargo test --test
native_public_rectangles. The new verifier is included in hosted
portable and physical-target qualification.
