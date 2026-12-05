# Pass 05 | public affine qualification and private source frontier

Target: macOS 26.5.1 (25F80), Apple M2/G14G. This pass extends the public
transform producer, not the unrestricted private SDF producer. Parent:
c579838c4c8c20d81d1153893d5dab50a9ddb77b. The immutable baseline is unchanged.

## Qualified public subdomain

Owned CoreGraphics concatenation and point application: 4,096 discovery and
8,192 independent confirmation cases, two process-identical captures per batch,
98,304 exact binary64 words. Concatenation applies the first affine then the
second, with the ordered fused multiply-add and separate translation addition
in the independent Rust, JavaScript and Python models. See the replay corpus,
public receipt and native/transform/verify_public.py. Inversion observations
are retained, not a newly recovered inverse implementation.

420 inactive mounted SwiftUI observations (60 discovery, 240 heldout, 120
confirmation; two process-identical captures per batch) cover identity,
translation, reflection, shear, rotation, nonuniform scale, nested transforms,
RTL/LTR, Regular/Clear, explicit display scales 1, 1.25, 1.5, 2, 2.75 and
3.5, with actual AppKit backing scale 2. All 1,680 canonical matrix words
match, and 836 of 840 position words match. The four position residuals in
three contexts are retained, max absolute 5.684341886080802e-14. The
public model layer point route has 3,184/3,360 exact words, same maximum.
The 84 clip-local boundaries are actual public hierarchy observations:
633/672 point comparison words exact, same maximum. No private clip
coordinate system is inferred. Native source and view ownership are explicit.

Adjacent modifier groups use observed ordered composition and individual
rounded binary64 zero-determinant discard, with 32 discarded modifiers
in the modeled routes. Near-singular nonzero values can survive; reject
invalid/exhausted inputs. Do not flatten across clip boundaries. Direct
and nested descriptions are not universally equivalent: 48/84 pairs
exact, 24 small residual pairs and 12 pairs above 1e-12 (max
303.4487112792244). Preserve actual hierarchy and readback in those cases.
Rebasing tests keep small local coordinates before extreme world translation;
subtracting after rounding cannot recover lost bits. Explicit resolved
descriptor translation preserves the existing SDF prefix and changes scissor
coordinates, without assuming a wrapper is a private descriptor.

## Private consumer frontier (not qualified)

Prior retained emit-sdf instructions show a nullable transform-object load
and binary64-to-binary32 conversion before normal and area arithmetic.
The retained static reading identifies four consumed double fields at
offsets 0, 8, 32, 40; the identity fallback and separate normal stores do
not identify the upstream selection. Prior live identity joins do not
capture the actual pointer or prove the nonidentity route. The Oracle blur
scale route is distinct: public requested scale alone does not determine
its actual consumed scale. Existing transform arithmetic and sign policy
remain unchanged: zero/nonfinite rejected, negative signed area allowed in
the diagnostic transform, positive-scale downstream bounds reject it.
No new live native normal/area or reflection reachability proof.

A synthetic resolved-record experiment was preserved, but the new combined
instruction verifier failed on a transcribed block digest; the correction
attempt was blocked by a safety check. It was not retried or bypassed.
Neither draft adapter is exposed; neither the synthetic corpus nor the
draft verifier establishes a release gate or a native caller witness.
See evidence/qualification/native-transform-source/UNQUALIFIED.md.
Legacy private instruction ranges and closure criteria are unchanged.

## Handoff

sdf.transform-source stays open; sdf.transform stays instruction-derived;
geometry-public and env-platform stay bounded-native. No baseline
uncertainty or Oracle obligation is eliminated. Pass 06 may consume the
qualified public wrapper only as public state and must use explicit
resolved SDF inputs where actual private selection is unknown. It must
not infer private pointer, clip, descriptor, normal, area, or GPU execution
from public matrix agreement. The actual source selection and all
consumed private lanes require independently authorized causal witnesses.
Authored extensions and continuous default rendering are unchanged.
