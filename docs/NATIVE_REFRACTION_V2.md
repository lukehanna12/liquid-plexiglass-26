# Pass 18 continuation | Causal finite refraction

Target 25F80 / M2 / G14G. Parent aad6e3c4bc02f7a2236e8ed122eff1e2a90f9ad8.
The prior V1 receipts and immutable operation baseline remain unchanged.

## Discriminating interventions

- 408 cases (34 bases, 12 interventions) split original premultiplied,
  opaque RGB and replicated alpha, isolate each lens by rebinding, compare
  narrow and wide selectors, zero refraction and bypass. Six bases are
  independently constructed held-out patterns, signed amounts, alternate
  thresholds and non-diagonal transforms.
- 2,944 constant-position cases eliminate raster interpolation as a
  sufficient explanation. Plateau textures read the blend weight and its
  complement independently, and direct-coordinate bypasses isolate displacement.
- 224 four-level mip cases distinguish explicit LOD with constant per-level
  color, then combine it with spatially varying premultiplied sources.
- 144 controls (48 triples) choose two different sampler bins by mathematical
  prediction before native execution. All 48 complex draws match the
  right-associated distribution bypass; none match the left-associated bypass.

All 3,720 new cases were repeated exactly (7,440 draws, 3,809,280 half
words per replicate). No compositor-owned original resource was accessed.
The preliminary zero-case LOD search did not discriminate any bins and is
not counted. The earlier LOD and candidate receipts remain retained.

## Recovered boundaries

For observed equal-blend mode-4 straight edges at radius four, the AIR
normalized distance is rounded to binary16 before scaling, and the scaled
distance is rounded before adding the rounded interior term. This is not
equivalent to rounding the final continuous distance once. The exact
float32 constants and cast order are in causal.py; this recovers the
observed intermediate distance difference without fitted coefficients.
Native fwidth for the original planar quads is replayed from the neighboring
finite distances; no general helper-lane or raster producer claim follows.

With h = half RNE and f = Float32 RNE:
- Lens t = saturate(h(-d*h(invHeight))), root = h(sqrt(h(h(2-t)*t))).
  Shift = h(h(amount)-h(amount)*root), fused subtraction.
- Row dot products use the observed Float32 transform and half narrowing;
  sample UV is Float32, not a separately rounded half UV.
- Displaced distance is h(d+shift). Each blur ramp uses Float32 reciprocal
  and FMA; each weighted ramp is half. Distribution is
  h(w0-h(r0+h(r1+r2))). Then half blur operand and half log2 feed the
  retained Q6 LOD / Q8 coordinate / shared-exponent half sampler.
- Outer weight uses the original signed distance with directed thresholds.
  Narrow mix = h(h(a*(1-w))+b*w), including the unrounded complement.
  Wide selector at base offset 206 uses h(a+(b-a)*w).
  RGB snap precedes premultiplied mix. Unpremultiplication is direct half
  division, not a separately rounded half reciprocal. Identity-face
  coverage and clamp use the measured half sequence.

Causal replay eliminates all 1,679 original residuals: 36,864/36,864
original words exact. The right-associated LOD replay matches all
228,864 fully covered four-mip words. The complete production point
fixture joins raw captured output words, original immutable source words
and independently replayed point operands: 328 cases, 83,792 points,
335,168 words. JS, Rust and physical Apple WebGPU match exactly.
The first GPU implementation had 18,595 mostly one-ULP errors; its
receipt is retained. Reusing Pass 16's 96-bit dyadic accumulation for
the exact half FMA and wide/narrow mix removes these errors without
tolerance or fitting.

## Runtime and boundaries

The continuous resolution-independent path is unchanged. Explicit
nativeFiniteRefraction binding routes preserve raw inverse-height and
precision selector words; existing JS background evaluation, Rust
Binding::evaluate_native_refraction and WGSL bindingMain consume these
with supplied finite point state and native-half source. Unsupported
face, shadow, holding, bleed, EDR and clamp contexts are rejected.
The Rust and JS CPU arithmetic and integer WGSL transport are independent
implementations; the WGSL dyadic kernel derives from the reviewed Pass
16 V4 algorithm. No global GPU instruction-mode or transcendental proof
is inferred from finite results.

The earlier material-to-ABI handoff is preserved. Automatic frame
geometry integration, curved/mode-5 fields, general interpolation and
derivative producers, BGRA refraction composition, active nonidentity
face/shadow/bleed and actual resource selection remain open. This
continuation does not promote any operation to native-proof or admit a
new denominator. It does not begin later foreground, temporal or
display assignments. The explicit point path is not an automatic
compositor frame or native resource join.

## Encoded BGRA8 follow-up

The previously open bounded BGRA8 composition comparison is now exact.
An additional 224 independently repeated owned native cases use four
encoded BGRA8 mips with opaque plateaus and spatially varying premultiplied
alpha. The independent replay reuses the Pass 12 integer sampler,
including channel order, Q8 UV, Q6 LOD and Q4 intensity. All 228,864 fully
covered output words match, without changing refraction coefficients or
rounding. The production bound Rust, JS and physical Apple WGSL consumers
match all 564,032 half/BGRA8 words (552 cases, 141,008 points), with the
prior half-only fixture and both earlier GPU receipts preserved.

Total continuation corpus: 3,944 cases, each executed twice, 7,888 native
draws and 4,038,656 output words per replicate. Only explicitly supplied
owned native-half and encoded BGRA8 sources are admitted to the finite
identity-face path. No automatic native resource/format selection,
general curved geometry, derivative producer or active appearance claim.
