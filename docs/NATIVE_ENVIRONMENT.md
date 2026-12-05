# Native environment and explicit color resolution | sequential pass 03

Target: macOS 26.5.1 (25F80), Apple M2 arm64; G14G identity is retained Oracle
provenance, not a GPU execution claim. Parent: 2fa02273ccaf6bb94a598ebd8d5cfc0e341f48de.
The immutable 116-operation baseline, 153 admitted/initial operation IDs and
three Oracle obligations are unchanged. No private helper inspection, active
fractional-scale window analysis, system-setting change, screenshot fitting or
authored extension is involved.

## Environment resolution and joins

The complete scoped public-input table is
`evidence/native-environment-contract.json`. It separates actual mounted
environment values, requested descriptor inputs, observed model/filter
state, and unsupported host/runtime producers. Its source is not a
hard-coded system palette. Only the observed configuration is qualified.

The initial two owned SwiftUI processes produced identical full model graphs and public
environment/color readback for 192 contexts: 128 single-variable controls
across two styles, two explicit schemes and four requested appearances;
64 orthogonal factorial held-out combinations. The requests for two
high-contrast appearance names did **not** result in high contrast:
the returned effective appearances were Aqua/DarkAqua and the observed
SwiftUI contrast was standard. The AppKit public appearance lookup likewise
returned the base names; no increased-contrast state was admitted.
A compile-time macOS SDK availability check rejected isHoverEffectEnabled;
it is not a supported macOS environment intervention. It was replaced by
public inactive/background scene-phase intervention, not a private API.
All actual windows were visible, inactive, non-key and non-main; focus and
appearsActive were false. The observed accessibility read-only flags were
false; no setting was changed or inferred from a failed request.

In each of the 16 initial paired base contexts, layout direction, enabled, legibility,
static interactive descriptor, explicit scene phase and accessibilityEnabled
independently left the serialized glass model graph unchanged. Scale changed
the refraction endpoint in all 16 pairs; the full graph changed in all 16.
This is a bounded observation, not a universal invariance theorem. The
192 confirmed public environment scale values, actual layout extents and
nine filter fields independently replay (1,728 fields). The separate
actual backing scale is 2 for these windows; it is not a substitute for the
explicit SwiftUI environment scale, viewport zoom or devicePixelRatio.
Semantic primary/secondary/red/blue/accent and an explicit linear color
are resolved from the very same EnvironmentValues supplied to the owned
mounted child. No automatic native palette is baked into the runtime.

The initial two owned AppKit processes produced identical 64 full graph/descriptor
contexts spanning Regular/Clear, Aqua/DarkAqua, layout direction, content
button enabled, corner radius 8/21, absent/systemRed alpha-0.5 tint.
Actual public getters, content identity, effective view and window
appearance, scoped drawing appearance, extended-sRGB semantic color
conversion availability, and actual filter graph are retained. All
576 selected filter scalar fields replay; explicit tint adds one filter
node in the observed graph. The host-supplied resolved tint color and the
actual tint matrix are separate evidence, not a universal hue producer.
No arbitrary private tint matrix or color-space conversion inferred.

No supported read-only state is treated as writable by private or
underscore setters. The host must explicitly supply native state or mark it
unavailable. Actual increased contrast, active/key/main windows, positive
focus, pointer/press events, accessibility/assistive modes and system
palette changes remain open; previous denied/blocked active-window
analysis was not attempted. No blanket no-effect rule is applied outside
the recorded paired domains.

## Corrected explicit RGB and HDR producers

For a finite Float32 signed channel x, retain its sign including -0.
Let a=abs(x). With each multiply/add independently rounded to Float32
(round-to-nearest even), the target observation supports:

    if a <= f32bits(0x3d25aee6):
        t = f32(a * f32bits(0x3d9e8391))
    else:
        z = f32(f32(a * f32bits(0x3f72a76f)) + f32bits(0x3d55891a))
        t = powf(z, f32bits(0x4019999a))
    output = copySign(t, x)

The former division by 12.92 lost a native low-branch word; the former
add/divide nonlinear input differs by multiple ULPs. The independently
rounded reciprocal/affine model matches 23,751 retained nonlinear sRGB
power lanes in two fresh standalone target libm runs and all 825 retained
low-branch lanes. The original retained receipts are unchanged; their
independent verifier now evaluates the corrected producer. Three fresh
phases (discovery, held-out, independently seeded post-selection
confirmation) yield 11,928 native public Color contexts. Native direct
binary64 sub-ULP input pairs agree after narrowing to Float32 in the
tested domain; this is not a proof about all public Double input ranges.
All 10,008 explicit P3 matrix output channels match from native decoded
operands. The first two rows omit the identically-zero blue coefficient:
adding an artificial +0 can erase -0 (15 observed lanes). The third row
uses the retained ordered three products. No fused arithmetic is inferred.

Opacity is two successive Float32 products with no clamping; last headroom
replaces previous metadata (including negative and signed zero).
All 59,640 modified RGBA/headroom fields and 59,640 composed HDR payload
fields exactly match the independent target instruction/standalone powf
replay. Target HDR encoding retains the earlier signed LMS constants,
separate rounded matrix products/adds and power exponent 0x3eaaaaab.
The corpus includes 1,920 targeted Float32 LMS-cancellation contexts
(640 per phase). Explicit native resolved color bypasses upstream
transcendental differences in the direct HDR join.

## Rigorous portable arithmetic envelope and residuals

`native/environment/power_interval.py` implements a directed integer
interval reference for positive Float32 x raised to the exact dyadic
Float32 exponent. Write the exponents as 5033165/2^21 and 11184811/2^25.
Normalize a dyadic input to an exact mantissa and power of two. Every
integer fixed-point product truncates lower / rounds upper outward;
every square root uses integer isqrt and its outward ceiling. Products
of the selected binary-fraction roots and integral powers bound the
mathematical result by monotonicity. Both endpoints are converted by
Pass 02's exact rational nearest-even packer. If they disagree, increase
the integer precision or reject the unresolved rounding cell. This proof
of enclosure does not depend on a host transcendental or observed
result. The finite corpus has no ambiguous rounding cells at the final
reference precision. Of 93,347 target power results, 92,806 equal the
mathematical nearest-even word; all are within one adjacent Float32 word.
The 47,450 distinct power arguments are replayed in JS and Rust.

For an admitted one-word power bound, each subsequent multiplication,
addition and power stage is enclosed independently using exact rational
Float32 round-to-nearest-even at interval endpoints. The signed root is
monotone, and multiplication evaluates the four endpoint products; this
preserves a conservative absolute enclosure even when the LMS sum crosses
zero. All native and portable output RGB and HDR channels are checked
against case-specific envelopes rather than a global normalized tolerance.
Direct matrix, opacity, headroom and native target payload comparisons
retain raw signed-zero words; interval comparisons use numeric ordering
of zero signs. Bounds are conditional on the stated power bound, which is
verified for this finite corpus, not asserted for arbitrary host libm
arguments. JS Math.pow remains the existing fast binary64 host function;
Rust powf remains the existing native/host Float32 function. No slower
reference solver is added to production rendering. No cross-platform
bit-exact claim follows.

The corrected independent retained Python replay reduces the former
maximum composed normalized error 0.000424032 to 1.3133683827575745e-7;
sRGB 1.1123338131570626e-7, P3 1.8820029329133707e-7. These are measured
portable errors, not universal bounds. A mathematical one-word difference
can still be amplified at LMS cancellation and during nonlinear composition.
The conditional interval verifier covers new targeted cancellation cases.
No proof of unrestricted private color selection, powf implementation,
matrix instruction body, arbitrary input/overflow domain, physical EDR
or actual display consumption is implied. All five primary ledger nodes
remain bounded-native. No baseline uncertainty is eliminated.

## Repeatability counterexamples and admitted live gate

The first exact-commit live attempt failed on full mounted graph equality
after the color batch replayed. The initial raw receipt is unchanged.
Independent unmodified repeats retain two SwiftUI and two AppKit full
graphs in `evidence/qualification/native-environment/recapture/`.
Two SwiftUI labels differ only by the compiler's generated module name;
this is explicit metadata and is corrected by fixing the compiler module
name. Actual optical discrepancies are not metadata: startup and later
samples can differ in face black, face white, face fill alpha, and shadow
fill alpha. They are automatic material operands, not resolved public
Color payloads or the nine environment-to-geometry filter fields. Neither
elapsed-time causation nor a unique settled endpoint is established.

The separate generated probes require three successive byte-identical
model-graph samples approximately 100 ms apart, with a three-second
deadline. This criterion does not consult any retained expected output.
Public state is read before the graph sampling; inactive/key/main status
is checked throughout. Finite observed stationarity does not imply
long-term settling or an automatic selector proof. The original raw
captures and all diagnostic and sampled-repeat raw captures are retained,
with exact hashes, per-context differences and generated-source hashes.
All admitted public readbacks, semantic words, geometry and the nine
selected filter values are exact across these captures. The comparison
rejects any discrepancy outside the four explicitly named numeric leaves
of glassBackground and the two exact compiler-name substitutions in the
historical diagnostic captures. It never substitutes values for those
leaves or infers a native automatic material producer.

Run `python3 native/environment/verify.py` for independent exact
reference, diagnostic receipt verification and portable Rust/JS replay.
`--live` recompiles the probes on the pinned target, repeats the admitted
scope, prints full-graph difference statistics, and compares native Rust
raw words. `--live --strict-full-graph` remains a stronger diagnostic;
it fails if any raw graph value differs. Do not interpret the scoped
gate as satisfying that stricter condition. A negative control changes a
qualified geometry value and must be rejected. A different actual
environment is a different evidence domain, not an excuse to overwrite
the original receipts.

## External OS-window shadow input boundary

The project owner reported on 2026-12-04 that an adjacent, partially
overlapping OS window cast a shadow onto the inactive diagnostic window.
This is an owner-observed explanation, not an independently isolated
causal proof of all four changing automatic material operands.
The authoritative machine-readable scope is
`evidence/native-input-provider-scope.json`.

A standard website does not have access to unrelated OS windows' live
geometry, z-order, occlusion or cast-shadow fields. Acquisition of that
external input provider is outside the LP26 equivalence requirement.
This does not exclude page-owned/simulated windows and their shadows,
host-supplied backdrop content (including existing shadows), native
optical shadow response, active/inactive material transitions, or
automatic material producers for supported inputs. Do not invent a
provider, infer unobserved geometry, or treat a contaminated capture as
a controlled optical comparison. Keep the raw evidence and all four
automatic operand residuals; the admitted repeatability gate and strict
full-graph diagnostic are unchanged. No baseline or Oracle closure is
credited for the exclusion. Future passes use this boundary when
designing matched-input evidence, not as a waiver of unrelated errors.

## Handoff

Pass 04 uses geometry-public, geometry-vector, geometry-sdf-field,
geometry-sdf-shadow and geometry-coverage. Start from retained
native-mounted-shape and scale controls plus the explicit environment
scale join here; do not use pixel density or browser zoom as native
geometry state. Keep native finite coverage separate from continuous
geometry, and retain the seven transformed triangle extent residuals.
Future private material, event and display passes consume explicitly
resolved colors and environment values, not hard-coded palette words.
