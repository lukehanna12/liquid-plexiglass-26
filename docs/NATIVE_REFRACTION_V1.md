# Pass 18 | Refraction envelope, active operand handoff and native execution

Target: macOS 26.5.1 (25F80), Apple M2/G14G; baseline parent
`9e0347c376808ac61670163dc0c45930ea5a4eb3`. Oracle main reviewed
`db696c3a43f0d1284103e4059c1cfe01ef7ca484`. The original diagnostic
and raw readbacks were preserved on the evidence branch after a transient
local connection failure. The current qualification includes those original
bytes, not a reconstructed or substituted capture.

## Recovered resolved graph

Retained AIR SSA `glass_background_sdf_no_bleed_lph`, lines 22–65:
signed mode gates face coverage, with a separate shadow mode
`abs(mode)|4`. The optical normal is the SDF shading normal (not
necessarily the distance gradient). The coverage calculation uses the
half derivative and 0x068e minimum width. Lines 71–80 apply the two
displacement matrix row dot products and narrow each result. Lines
256–271 evaluate the inner envelope; lines 292–338 feed the displaced
distance to the blur distribution and submit displaced UV and LOD to
the same source texture. Lines 347–437 independently evaluate the
outer envelope, calculate the ramp from the original signed distance
(not displaced distance), and mix the two premultiplied RGBA samples.
The ramp is saturated and multiplied by outer opacity; reversed endpoints
retain their orientation. Positive opacity selects the outer sample
even at a zero-weight endpoint. Lines 441–460 bypass refraction when
complex mode is false. Lines 465–472 unpremultiply after the four-channel
mix using alpha floor 0x068e. RGB tiny-value suppression precedes the
mix; alpha is retained. The existing downstream face, bleed, shadow,
holding and clamp consumers remain unchanged.

For signed distance d, signed amount A, positive inverse height I,
the continuous envelope is t=saturate(-d I), A(1-sqrt(t(2-t))).
The sample coordinate is UV + M n E; the blur distribution uses d+E.
Inner and outer have independent heights and amounts. Native AIR
declares explicit binary16 casts and operations, including amount and
inverse height narrowing, half radicand, root, sample coordinate and
mix boundaries. Pass 09 independently establishes finite primitive
semantics, not native fast contraction; Pass 10 retains mesh and
helper-lane counterexamples. The separately rounded reference is
therefore kept separate from the continuous production route. This
pass does not change the default numerical renderer or silently
select a candidate by observed visual agreement.

## Actual native executions

The owned Metal probe loads the target QuartzCore vertex
`sdf_filter_vert_lph` and fragment `glass_background_sdf_no_bleed_lph`,
using an offscreen RGBA16Float 64x4 destination. All source levels
are uploaded, read back byte-for-byte, then bound to texture slot 3.
No original compositor background texels are read or inferred.

- 52 original draws, twice: 36 explicit half texture cases, 16
  diagnostic rebounds of eight Pass 17 analytic binding descriptors
  with new owned BGRA8 mip levels. 53,248 words per run. Explicit
  positive outer, signed amounts, reversed thresholds, exact
  threshold controls, transformed fractional normals, opaque and
  premultiplied variable alpha, negative mode and simple bypass.
- 60 paired interventions, twice: same source, same vertices,
  same material payload except one amount, opacity or complex flag.
  61,440 words per run. Inner-only zero-outer and zero-opacity
  controls are byte identical; zero-inner changes output. Outer-only
  zero-inner is identical; zero-outer and zero-opacity change output.
  Both amount interventions and zero opacity change the mixed,
  threshold, normal, reversed and alternate affine cases.
- 66 prior-active-binding rebounds, twice: 20 historical mounted
  window/control observation-to-binding rows (11 distinct positive
  mode payloads, 10 active-outer rows), 560 exact independently
  reconstructed refraction bytes. Each of five distinct enabled
  outer payloads changes output for both source seeds when either
  outer amount or opacity is zeroed. Six distinct disabled payloads
  retain identical output in both interventions. Clear active
  endpoints can have nonzero amount and height while opacity is zero;
  they do not qualify active outer execution. Prior captured suffix
  and positive mode trace row hashes are checked; only eight zero
  ABI padding bytes are added for diagnostic execution. The
  original texture dimensions/identity are not inferred. 67,584
  words per run.

All 178 cases are repeated byte-identically (356 completed draws;
182,272 half words per independent run). The original raw evidence
and both replicates are retained, with source/case generators and
hashes. New interventions disambiguate branch reachability, not
unique intermediate register words or full native compositor lineage.

## Independent arithmetic comparison

The Python reference evaluates 36 predetermined combinations of
noncontracted/fused/continuous envelopes, UV narrowing and mix order
against the directly executed native half source results. The best
single global candidate is fused envelope / continuous UV / float
mix: 35,185 / 36,864 exact words, 1,679 residuals. Best per-profile
results (not a universal operator) are 4,075/4,096 inner,
3,939/4,096 outer, 3,836/4,096 mixed, 3,780/4,096 reversed,
3,735/4,096 alternate affine, 3,898/4,096 exact threshold and
3,798/4,096 fractional normal. Simple and negative mode are exact
in the declared zero-shadow cases. This falsifies naive separate
half execution; no fit or assumed unique lowering is accepted.

The existing continuous Rust/JS/WGSL optical operator is preserved.
The independent continuous JS replay uses explicitly ideal affine
interpolation and same-primitive quad distance widths, not recovered
native helper execution. It retains all original, intervention and
rebound cases, with per-profile exact word counts, maximum absolute
residuals and mismatch digest in continuous-replay.json. Neither
its results nor candidate arithmetic constitute a native pixel proof.

For the instruction-level noncontracted half coordinate reference,
Python, JS, Rust and physical Apple Metal WebGPU agree across all
2,304 rows (16,128 words). Inactive branches in these arithmetic
rows are synthetic coordinates, not claimed executed native reads.

## Runtime handoff

`resolveNativeMaterialBackgroundBindingV1` (JS) and
`native_filter::resolve_material_background_binding_v1` (Rust)
compose the existing Pass 15 resolved-extrema material producer
with the Pass 17 ABI binding writer. The caller supplies the
explicit material style/scheme/profile, extrema and display scale;
the producer now supplies inner and outer amounts/heights,
thresholds, blur distribution, refraction opacity, complex selector
and the other resolved material scalars without a duplicate
manually assembled scalar object. The inactive V2 path reuses the
same mapping. Source dimensions, capture affine, matrices,
Context clamp/EDR, padding and the input analytic prefix/field
are still explicit, and the V1 diagonal displacement constraint
is preserved. The raw active test joins 560 exact refraction bytes
to prior mounted positive-mode bindings, including ten enabled
outer rows. The new binding is directly consumable by the existing
Rust/JS renderer and raw WGSL consumer; physical Apple WebGPU
checks 260 points including thresholds and coverage, zero bound
versus normalized differences, maximum CPU/GPU error
1.4457038377546638e-7. The actual prior full active material payload
is not automatically reconstructed by this test.

## Non-closure and dependencies

All three ledger operations remain bounded-native. No immutable
baseline denominator, provenance history, Oracle closure criteria
or closure status is changed. The actual executed G14G contraction,
UV and sample coordinate semantics are not identified uniquely;
active nonzero outer branch is observed but finite residuals remain.
Nonzero LOD and blur-dependent active payloads execute in the rebound
cases, yet the exact per-sample LOD/derivative chain and active bleed,
sampled-SDF and other unobserved active routes remain open. Exact
native interpolation, steep curved gradients and arbitrary mode-5
execution, precision selector alternatives, active appearance/clock,
resource selection and original source identity remain unresolved.
Pass 19 must keep the exact primitive/half and continuous contracts
distinct, and must not treat these finite draws as complete
LG-SR-NATIVE proof. No blocked operation was retried or routed around.

Reproduce portable evidence with:
`python3 native/refraction-v1/verify.py`,
`python3 native/refraction-v1/interventions.py`,
`python3 native/refraction-v1/active_handoff.py`,
`python3 native/refraction-v1/portable-check.py`,
`node native/refraction-v1/continuous-replay.mjs`.
Tests: `cargo test --test native_refraction_v1`,
`node --test tests/native-refraction-v1.test.mjs`,
`LP_NATIVE=1 node scripts/native-refraction-v1-gpu-check.mjs`
(on the target physical Apple adapter) and the portable hosted
counterpart without LP_NATIVE. Direct native reproduction is
`Probe.swift` with the retained case files and owned sources.
