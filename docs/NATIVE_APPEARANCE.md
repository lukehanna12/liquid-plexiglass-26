# Native appearance operators | retained AIR evidence

The prior implementation exposed measured native static tint and button matrices but did not numerically consume them. The pinned Oracle at 9ba14d6e18442cd2b833a64a2983d9783f38d8aa includes three recovered static helper bodies from the 25F80 / M2 / G14G QuartzCore default.metallib fixed_frag_lph_cph program. The exact retained record is copied without changes into evidence/qualification/native-appearance/clock_text_effect_operators.json (Git blob 72356fa22f6fc7e3d3b7a78c4e209067f29e8a43). The executable counterparts are independent Rust f64, JavaScript binary64 and WGSL f32 real-arithmetic models. No native fast-math half execution claim.

- vibrant_color_matrix_sover: unpremultiply sampled RGB using native half epsilon 0x068E, apply 4x5 affine map including input alpha, clamp transformed alpha, premultiply and multiply by source coverage, optionally clamp signed straight RGB to [-0.75, limit] or preserve hue by peak scaling, then source-over the sampled destination.
- backdrop_aware_vibrant_color_matrix_sover: identical matrix and foreground operations, but use the separate explicit destination for source-over.
- sdf_key_fill_highlight: normalized field normal, signed distance with supplied offset, two independent width/falloff/direction/threshold gates, explicit derivative coverage with native float32 floor, discard at the native epsilon, and separate gain-normalized premultiplied key and fill colors. The unused field component remains unused. No authored rim, illumination direction or gain is inserted.

The public matrix interface interprets a 4x5 row-major measured CAColorMatrix as the mathematical affine map; AIR uses five half4 columns. This interpretation and the use of continuous arithmetic are explicitly non-native packing/execution assumptions. Shader selection, native uniform producer, actual graph ordering, clamp policy and per-layer source coverage remain host-resolved. Tint hue creation and native event timing are not identified by these helper bodies. The existing portable presentation route is unchanged for unresolved cases.

The static Regular capsule path now has a direct bounded resolved-luminance entry point. Native 25F80 realized size observations establish adaptive behavior through 64 points and static behavior at 64.5 points. The 25 controls span horizontal, vertical and square capsules and two grayscale values; the existing 66 lattice and eight notification controls supply the conditional settled arithmetic. The 32..65 point geometry extension is a bounded mathematical generalization; the gap (64,64.5) is rejected, never silently interpolated. The host provides realized dimensions and resolved 1/64 native notification, not source RGB or display density. The caller refreshes the binding if geometry, backdrop or state changes. No unrestricted native layout snapping or feedback producer is asserted.

## Verification

The source test verifies the retained Oracle record and helper digests, checks mathematical controls for both vibrant variants, signed/hue clamp, measured button/tint matrices, highlight discard and normal invariance, and all 25 retained settled geometry observations. Rust/JS and WebGPU tests execute the same independent inputs, not pixel fitting. The Apple hardware variant is available with LP_NATIVE=1. No complete native framebuffer equivalence follows from backend parity.

The recovered exact C-stage compositor operators additionally have an independent WGSL implementation, not merely a JS/Rust diagnostic. See COMPOSITOR.md.

Pass 16 adds a host-confirmed inactive public capsule descriptor-to-matrix
selection in the window foreground interface. The observed tint gradient
and destIn mask own distinct layers; the inactive vibrancy model is
hidden. The independent consumer still requires actual sample/destination
and coverage operands. See [NATIVE_TINT_V1.md](NATIVE_TINT_V1.md) for
the new exact model words, automatic zero-alpha route and unresolved
positive-opacity output residuals.

## Inactive positive tint half execution

See [NATIVE_TINT_V2.md](NATIVE_TINT_V2.md) for the independently verified bias-first G/R/B fused-half sequence, resolved public HDR alpha handoff and same-frame paired mutations. Active hue and arbitrary mask/source lineage remain unqualified.

### Pass 19 strengthening: direct target finite appearance

On 25F80 / Apple M2, the owned offscreen Metal probe uses the actual
QuartzCore `fixed_frag_lph_cph` function and independent vertex/texture
inputs. The observed metallib slice is SHA-256
`6edb78758148520332f96b403b5e63b09d6a8a577806c2d99e87eafe87c2f502`.
Texture selector 0 and blend selectors 42/43 distinguish backdrop-aware
and ordinary vibrancy; texture selector 66 / blend 62 isolates key/fill;
texture selector 1 / blend 62 supplies an identity control. The target
is unblended RGBA16Float, with a distinct discard clear sentinel.
Matrix columns begin at byte 96, clamp/hue at 136, key at 208, fill
at 216, shaping at 224 and key/fill colors at 232/240. These are explicit
owned input bindings, not automatically recovered material producers.

The finite matrix arithmetic unpremultiplies using direct half division
with the existing epsilon, then performs bias-first G,R,B,A fused half
accumulation. Saturate alpha, multiply coverage in half, premultiply
RGB by that combined alpha, apply the optional signed or hue-preserving
clamp, repremultiply, and perform fused source-over against the
separately supplied destination. The exact signed-zero counterexample
(357 differing words, 345 points) and its matching historical shader
are retained; the corrected integer dyadic implementation preserves
signed zero. CPU and physical Apple WGSL reproduce all 122,880
vibrancy words (120 ordinary and 120 backdrop-aware cases).

For key/fill the recovered finite route rounds each normal-square and
their sum to half, then rounds reciprocal square root to half. Round
the normalized normal to half, round the distance-plus-offset to half,
and use an explicitly resolved Float32 derivative. The directional
window and threshold calculations yield half weights, the half sum
controls discard, and the half gain/division terms feed the half key
product followed by fused fill accumulation. The distance cutoff is
-5. Curved distances, nontrivial normals, independent isolated gain
controls and held-out fields are included. 152 quad-constant-normal
cases reproduce 77,824 words, including discard decisions. 48
varying-normal candidate cases retain **497 residual words** of 24,576;
the candidate is not a qualified varying-normal implementation.
10 independent identity controls reproduce 5,120 words.

The complete native experiment contains 450 distinct cases, captured
twice (900 draws). Independent replay and physical Apple WebGPU match
200,704 qualified appearance words across 50,176 samples, with 14,211
discards represented as an explicit flag and zero color. See
`native/appearance-finite-v1/` and
`evidence/qualification/native-appearance-finite-v1/`. Rust's existing
Vibrant and Highlight operands expose explicit finite methods; JS and
WGSL use the existing appearance evaluator with explicit
`nativeFiniteAppearance` and, for highlight, `quadNormalConstant`.
Finite operand bounds prevent unchecked intermediates. Ordinary
continuous appearance is unchanged. A host-resolved matrix may join
this route only if its operands satisfy the exact half contract;
do not round continuous geometry or infer automatic producer selection.
The evidence does not establish native framebuffer blend, arbitrary
derivative quads, private resource order or authoritative G14G ISA.

Pass 20 strengthening: the explicitly resolved varying-normal key/fill route (JS quadDerivativeResolved: true or Rust evaluate_finite_resolved_derivative) qualifies the recovered directional dot and selected reciprocal-FMA gate on retained and fresh prospective owned native controls. All 497 prior residuals are resolved in this scope. The high-ramp/wide-division alternatives remain observationally indistinguishable; explicit derivative remains required. See PASS20_HANDOFF.md for independent backend qualification and preserved counterexamples. The old quadNormalConstant route and default continuous appearance remain supported.
