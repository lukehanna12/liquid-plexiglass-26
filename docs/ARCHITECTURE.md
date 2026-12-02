# Architecture and claim boundaries

## Shared model
Pinned Oracle data and pinned DoFinances continuous-glass research are retained with Git blob identities. Browser compute and fragment entrypoints call the same WGSL evaluator. Rust and JS independently transcribe the logical equations and are cross-tested. Regular native half4 face rows are decoded and tested against both process traces. Both Clear and Regular now use measured half4 face rows. The scheme-specific Clear rows are directly verified at 220 x 95; extending them to other sizes is an explicit extrapolation, not a general native compositor proof. The finite selected offscreen Surface scale is .25 for both styles, distinct from initial backdrop scale (.25 Regular / .5 Clear). Material blur pitch, lighting, tint, interactive motion and merging are explicit browser extensions of finite evidence. They are not hidden claims of native arithmetic.

Logical geometry includes native modes 4/5, a Euclidean round/capsule extension, and normalized Bézier outlines. Fixed bilinear backdrop sampling and analytic footprint integration are independent of output density; retained finite dyadic compatibility helpers are separate from continuous real-valued extension. GPU f32 has a finite numerical domain; path budgets may reject ambiguous boundaries. No fixed geometry raster, pixel-size-dependent SDF cache or baked normal maps. Canvas pixels, sampled backdrops and finite antialiasing necessarily remain finite.

## Public surface matrix
| API/feature | Web | Rust | Qualification |
|---|---|---|---|
| regular / clear / identity | Glass | public::Glass | finite material evidence plus projection |
| tint / interactive / appearance | yes | yes | authored lighting, no native dynamic proof |
| rectangles / capsules / circles / asymmetric corners | yes | yes | finite modes + analytic shapes |
| arbitrary vector contours | CPU/GPU Bézier | adaptive even-odd and nonzero curve field | simple disjoint or nested outlines, bounded |
| effect identity / namespace | yes | Effect descriptor | authored semantics |
| container spacing / union | native-style shared backdrop batches, first-member bounding-shape unions, size-reduced operands, explicit AIR union and measured tint-mask projection | EffectContainer and explicit union field | measured layer topology and operands; recovered angular SDF union law with continuous execution, native scene-order/scale and animated producer open |
| matched/materialize/identity transitions | yes | Effect descriptor matched / materialize / identity | interpolation, no native timing proof |
| glass / prominent button | yes, explicit Glass overload | style constructors | authored tint and event response |
| AppKit view lifecycle, native content interaction, environmental accessibility | host integration required | host integration required | not a full AppKit replacement |
| exact dynamic compositor, EDR / ColorSync | not established | not established | Oracle obligations |

The WebGPU union compute route supplies the continuous union field from the CPU; ordinary geometry and optical evaluation run entirely in the shader. The direct fragment route supports single surfaces. Both the single-surface and union readback routes use the same footprint-relative precision policy; the CPU fallback retains original logical coefficients rather than reading rounded transport words. A production host should own layer ordering, source acquisition, accessibility, native control semantics and device-loss recovery. The demo does not capture arbitrary DOM content automatically.

## Native evidence boundaries
The Oracle's three open obligations are LG-SR-NATIVE (general AIR-to-G14G arithmetic), LG-Q-NUMERICAL (display color pipeline), LG-P-SCALARS (final blur radius scale). The goal here is native fidelity within the standalone library scope, not closure of all Oracle proofs. No native law is inferred solely from appearance. Native visual captures are used only for integration and regression validation, not as substitutes for recovered internals or as the optimization objective. See [native-first optical and resolution contract](EVIDENCE_POLICY.md).

The optional explicit `blurContext` carries either the native mip helper dimensions, second radius operand and transform scale (200 retained causal joins), or the effective read-back affine, pre-mipmap Float32 cache scale and actual Surface flags (80 new native observations). The latter uses the larger axis-image norm, not a singular value, and the native bit-7 halving branch. This is not a public universal producer of those operands. Vector canvas presentation uses adaptive CPU evaluation where the fragment interface cannot report unresolved subsamples, and readback falls back on an unresolved GPU curve. Original curves remain authoritative at every magnification.

The explicit `projection: "air-background"` route (Rust `Glass::air_background_surface`) implements the finite static, untinted no-bleed LPH face and clamp stages, with no authored rim or interaction contribution. It consumes premultiplied working-space RGBA and uses the exact retained half epsilon 0x068E. The original presentation profile remains distinct; foreground base algebra is available explicitly, and final display lineage is not recovered. The full AIR graph is pinned by its original blob identity, and low-alpha and signed color controls verify the continuous algebra independently across Rust, JS and WebGPU.

The explicit standalone output-stage API is deliberately separate from the presentation shader. It evaluates signed extended-sRGB, the retained ColorSync curve/matrix parameters and five fixed-target encodings. The fixed encoding candidate matches all 300 retained rows; fresh, larger XR sweeps retain one-code residuals. This is finite output-stage evidence, not runtime Q closure. See [output contract](OUTPUT_COLOR.md).

The public SDK value probe separately validates five default-shape path-element comparisons and 24 equality controls, including absent versus explicitly transparent tint and distinct zero-opacity colors. The explicit native-default descriptor is a capsule counterpart; nil tint is a no-op. The existing browser constructor default is unchanged. These public-value controls do not prove the private dynamic renderer or arbitrary SwiftUI Shape behavior.

## Explicit LPH optical route (RC4)

The independent Rust, JS and WGSL continuous evaluators consume supplied no-bleed base uniforms and a fixed normalized mip lattice. They reconstruct the inner/outer refraction envelopes, shifted shadow samples, shadow polynomial, face/outer mix, matrix and holding/clamp/EDR operations. The JS decoder supports the documented 224-byte base and 272-byte SDF layouts, plus the 264-byte extent with all consumed fields available. Five retained uniform inputs are verified for their original blob digests and exact field placement. These are input controls, not native output-equivalence witnesses. The explicit background decoder now supports edge bleed; the ARM64-inapplicable workaround branch still fails closed. Zero-weight intervals may be eliminated in the continuous model; native half/NaN and fast-math execution are not claimed.

The host-supplied frame API computes continuous logical geometry at each final sample, uses binary coverage quadrature and preserves premultiplied results. GPU transport is guarded by the footprint-relative heuristic; deep zoom uses the CPU route. Source capture rectangle and shadow translation are explicit. The existing presentation pipeline remains distinct and unchanged.

The explicit blur-caller ABI now reproduces 160 retained helper joins and matches the selected scale and blur words in the 80-case independent encoder witness. Static tint graph matrices, counts and scale are exposed independently from the visual tint model. Two fresh mounted SwiftUI runs reproduced all captured static graph values across 208 cases. This does not recover hue composition or actual dynamic event transitions.

The [explicit native blur helper](BLUR_HELPER.md) now has a direct, identity-checked target probe reproducing 18,621 cases, including high mip counts, zero secondary inputs and native capture bounds. The user-facing public scalar producer is still not unrestricted. Both Rust and JavaScript carry the explicit global gate through the host blur context.

See [SDK public interface coverage](PUBLIC_INTERFACE.md) for the current cross-backend descriptor, vector and container APIs and their host responsibilities.


## Optional compact browser distribution

Run npm install --ignore-scripts followed by npm run build:browser in the private source checkout (esbuild 0.25.12). The output in dist/ contains the complete index, reference and WebGPU entry points, shared ES modules, and byte-identical WGSL assets. Serve the whole output directory from the same origin. The source package exports are unchanged. The build verifies the exported names and copied shader bytes, removes only recognized stale generated chunks, and refuses unrelated files in the output directory.

The native Apple M2 A/B receipt in evidence/optimization/browser-bundle-apple-m2.json compares 23,232 float32 words and 884,736 RGBA8 bytes exactly against the source modules. The distribution reduces resource bytes and requests on that control set. Minification, bundling and resource compression are portable packaging choices, not native optical operations. The isolated draw timing is not a cold startup measurement or a superiority claim against another library.

The ordinary singleton renderer selects the native-derived AIR background face automatically for the measured uniform grayscale capsule domain. Other sources retain the documented portable presentation model. See [AUTOMATIC_MATERIAL.md](AUTOMATIC_MATERIAL.md).
