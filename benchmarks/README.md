# Benchmark protocol

The pinned registry contains 40 discovered public candidates, ordered by GitHub stars. This is a transparent search population, not proof of exhaustive web discovery or optical rank. Some are reusable demonstrations, not packaged libraries; source audit labels must retain that distinction. The source census scans actual pinned Git blobs without installing or executing third-party code; regex hits are inspection pointers, not feature certification.

Run `python3 scripts/audit-competitors.py` for a reproducible static inventory. Run `npm run bench` for our logical CPU throughput. Neither gives a fidelity ranking. The primary native ranking requires matched intermediate operator measurements against pinned Oracle evidence. See [native-first optical and resolution contract](../docs/EVIDENCE_POLICY.md). The existing aligned capture harness is secondary integration validation only, not a native fidelity ranking. The scorer rejects missing/mismatched controls and never assigns zero to unsupported cases. Do not compare different native versions, screenshots from unrelated demos, or a simulation against itself.

For a measured ranking, create a capture manifest containing target, required_cases (unique ids), native (frame entries) and candidates (name, revision, frames). Each frame entry contains case, file (raw RGBA8 relative path), sha256, width, height, color_space, density, source_sha256, roi ([x,y,w,h]). Capture the entire scene with an identical background and viewport; use an agreed fixed lens ROI. Include a separate edge band and interior case set if needed. Run `python3 scripts/score.py capture-manifest.json --output benchmark-output/fidelity.json`.

Do not fit recovered native parameters to pixels. Use documented competitor defaults, or separately label any native-internal calibration and lock those settings before holdout measurements. Report all coverage, failed captures, frame times, environment and error distributions. A competitor without a supported shape remains unranked for the full suite. No native visual capture is present in the portable checkout; actual native ranking is outstanding.

## Runtime pilot
Twelve pinned upstream candidates have exploratory adapters in `runtime-adapters.mjs`. The isolated GitHub workflow fetches the exact revision, bundles source without upstream build scripts, and uses two 320 x 64 logical-point pill controls. Only changed pixels with an aligned host rectangle pass the capture smoke check. The resulting report records failures and image hashes; it is not a native fidelity result or certification of material parity. Some libraries expose no native material switch, so their documented defaults are retained. Before a ranking, independently inspect actual lens alignment, variant mapping, runtime failures, and fill the remaining adapters. Never run untrusted upstream scripts in the authenticated local environment.

## Matched internal geometry operator

`operator-mappings.json` records reviewed corresponding rounded-rectangle distance expressions, exact upstream Git blob identities and source locations. The source census verifies those identities, and `node scripts/operator-bench.mjs` evaluates their algebra on 1,156 common logical corner queries against the recovered continuous mode-4 AIR reference. It reports distance errors normalized by the corner radius, and sign disagreements. The mapped formulas are mathematical transcriptions, not executed upstream runtimes; helper and coverage fields are explicitly distinguished from optical fields. Identical formulas are reported as one mathematical operator class, even if multiple libraries use it. No score is assigned to unreviewed operators; no aggregate library ranking is asserted. This is the first stage of the internal comparison, not the full 30-competitor gate.

The expanded source-bound geometry cohort includes circular, p-norm, polar Hermite and native-derived intermediate-half models. The last model is a serious peer, not a generic glass effect. Identified outward normals are scored separately in radians. This remains a stage-specific comparison against an AIR-derived continuous reference, not a universal native ranking. The half cast is not automatically considered a native fidelity defect: the retained target-owned Metal experiment demonstrates that cast placement can be significant. No aggregate winner is certified.

## Matched refraction profile stage (RC5)

Twelve reviewed source operators (including the original amazing-glass, glass-effect-webgpu and glisse profiles) are measured separately at 384 inward-depth queries each. The tests use explicit bezel/thickness pairs and IOR 1.5, with their edge responses normalized at depth fraction 0.000001. Sample table interpolation is retained where present. This tests scalar profile shape, not absolute displacement, direction, capture coordinates, final composition, or native execution. The pinned source census checks each added line range and blob. It does not establish a full comparative ranking.

The additional reviewed controls include the 256-sample squircle/Snell bevel of zakisheriff/Liquid-Glass, the inward smoothstep intensity helper of quickLiquid, and the shallow-refraction power component of webgl-apple-liquid-glass. Each retains its individual scope in the machine-readable report. The last two are component-only measurements and must not be interpreted as complete displacement scores. The original six retain the pinned source identity and line-range receipts. The full 30-competitor gate remains open.

The expanded cohort additionally covers the raw squircle Snell profile of hyalite, the optional elliptical ray branch of liquid-glass-forge, the isolated superellipse Snell component of shayann07/liquidglass, the optional nearest-sampled rim LUT of liqui-design, the center-coordinate contraction component of liquid-glass-webgpu and the scalar edge/bevel component of liquidGL. Optional variants and component-only controls are individually labeled. None is interpreted as a complete optical or material score. Twelve stage comparisons and thirty mapped geometry operators still do not constitute thirty full comparable suites.

The multi-scale geometry stage now exercises all 30 source-mapped operators at six scale factors from 0.001 through 1,000,000 on the same 1,156 logical queries. Reported scale covariance is measured separately from distance fidelity; mathematically scale-covariant peers can tie. Three additional refraction controls are explicitly component-scoped (forward-difference Snell, rounded edge power/mask and biconvex straight-edge). The reviewed height-field power component is unranked because its input is normalized height, not the common inward-distance coordinate. These expand the intermediate-stage comparison but do not establish a full 30-library ranking.

The geometry stage fails closed unless every one of the 30 pinned source mappings is verified. The quickLiquid line receipt ends at the final nonempty source line (180), not the trailing newline. Missing or failed sources cannot count toward the comparative cohort.

## Independent native public path diagnostic

Four exact SwiftUI continuous rounded-rectangle path control sets were captured on 25F80 / M2. The native probe reproduces the checked-in first-quadrant controls (the final straight segment is split at the symmetry axis). A polynomial closest-point evaluator compares the actual public boundary distance, including inside/outside signs, on the same 1,156 queries against LP26 and every mapped competitor. This is independent of the recovered AIR distance formula. Public shape distance is not necessarily the native optical field; a lower error here does not establish a better glass renderer. The diagnostic is kept separate and cannot upgrade the full comparative gate.

Five additional corresponding normal operators are source-bound and evaluated separately: quickLiquid central differences, archisvaze forward differences, liquid-dom p-norm gradient, glass-effect-webgpu central differences, and liquid-glass-js normalized center direction. The benchmark now retains a per-library, per-stage coverage matrix. Unknown or component-only rows do not qualify an entire stage or count as a loss. Full comparative superiority remains unqualified.

## Comparative release matrix

After the source audit and operator benchmark run `node scripts/release-matrix.mjs`. All 30 pinned peers, ten component groups and four metrics are enumerated. Model diagnostics and unresolved cells cannot qualify. A native fidelity tie qualifies only with independently evidenced exact zero native error for both implementations. See [scoped release gate](../docs/RELEASE-GATE.md).

## Extended resolution and runtime controls

The resolution contract test exercises 1,080 matched logical samples across geometry variants, both appearance schemes, all three materials, tint and interactive state, with independent density/magnification pairs through 1,000,000x. A separate control checks matched transitions and merged containers. This tests the portable reference, not unlimited precision or unrestricted native equivalence. The runtime pilot adds four source-pinned default-API adapters; results are exploratory and failures remain visible. LP26 must complete both pilot scenes or the runtime workflow fails. Resource bytes are local requested asset bytes, not installed package sizes.

## Isolated spatial blur controls

Two source-pinned Gaussian blur implementations now have an explicit common-support impulse diagnostic against the recovered continuous diamond. Normalize mass to isolate shape and retain the original mass in the report. The Glass-HQ frost cell kernel and jeantimex fractional-offset WebGPU Gaussian are not assumed to occupy the same native mip-production stage; the comparison does not establish full blur fidelity or certify an actual runtime. It supplies numerical coverage where no blur diagnostic previously existed. Public-path errors for all thirty mapped peers are also printed separately in CI.

## Fidelity-preserving shader optimization probe

The candidate specializes the zero-footprint diamond point sampler by retaining the original source-cell rebasing, index clamping, hat weights, accumulation order and tap positions, eliminating only the general integration/prefix branch. A WebGPU A/B probe injects the candidate shader in a separate browser page, compares complete float32 compute outputs and RGBA8 frame bytes with the pinned production shader, and times queue completion. The production shader now adopts this specialization after exact A/B agreement on both Apple M2 and SwiftShader; original source and receipts are retained. Two interleaved Apple M2 viewport tests show lower median completed draw time. The initial small-viewport hardware timing was noisy and is retained as well. CI timing is software GPU only, not Apple hardware qualification.


### Compact browser distribution

Run LP_BUNDLE=1 node scripts/point-specialization-check.mjs after installing pinned esbuild and Playwright. Set LP_NATIVE=1 on the exact Apple M2 target. The source and generated package expose the same entry-point export sets and use byte-identical WGSL files. The A/B harness validates adapter identity, positive exact control counts and equal output lengths. Report resource bytes and request count separately from completed draw times; neither establishes comparable cold startup against peers.

### Exact-target hardware fixture pilot

The optional native capture mode requires the pinned Apple M2 / macOS build
25F80 target and an explicit peer filter. Fixture-minified mode applies the
same bundler minification policy to the selected LP26 and peer entry points.
The full API compact distribution is a separate measurement. The retained
receipt at `evidence/comparisons/apple-m2-regular-pill-fixture.json` records
two regular-pill scenes, GPU identities, harness blob IDs, resource byte
counts, frame hashes, and 12 post-warmup readback samples per scene.
LP26 compact and fixture-minified browser frames matched exactly.

The pilot is not a competitive qualification: draw-plus-readback includes
CPU transfer, peer optical work differs, and adapter-ready timings are not
equivalent cold starts. The peer is faster on the observed readback control.
Native-window capture remained blocked by the screen-capture permission
boundary. No native fidelity result is inferred from these browser frames.
The preceding isolated browser cohort run captured 15 of the 30 required
peers, with 21 attempted. Capture success is not component-level qualification.


### Guarded interior point specialization

Only cells strictly interior on both axes, with both fractions strictly
between zero and one, use the shorter path. Original floor/ceil indices
are base and base+1; clamps are identities and the same four products
are accumulated in the same order. All other cells retain the original path.
Both GPU backends matched 23,232 query words and 884,736 rendered bytes,
plus 194,400 direct point words on 48,600 signed-source and edge controls
each. Guarded Apple M2 interleaved medians were 2.2875 to 1.875 ms
(640 x 128) and 7.4875 to 3.8125 ms (1024 x 512). The small software-GPU
timing was slightly worse. Finite evidence is not a universal GPU compiler
proof or peer superiority result.

### Owned native offscreen reference

The optional `native/capture-offscreen.sh` uses an owned SwiftUI layer
tree and public CARenderer Metal target, not system-window capture. At
1x, the source-only frames match the seeded RGBA8 input exactly after
vertical orientation normalization. The glass frames change pixels inside
the intended lens only. Two independent native processes differed by
at most one output code, so both witnesses are retained and the strict
exact-repeat check reports failure. The receipts and lossless frames
are under evidence/qualification/offscreen-reference. The reference is
not equivalent to active WindowServer display output, and cannot
independently qualify individual optical components.

The single-fence hardware fixture uses readPixels mapAsync as the
completion fence; there is no redundant LP26 idle call before readback.
Both original and revised measurement receipts are retained. This
is a benchmark correction, not a reduction in optical work.

The same Apple M2 1x fixed-source pilot compares LP26 and the pinned
Oliverrr2424 WebGL implementation against both native offscreen witnesses.
The ROI RGB RMSE ranges are 24.90-25.06 versus 86.47-86.61 for seed 193,
and 25.40-25.42 versus 88.06-88.07 for seed 197. Native replicate RMSEs
are 0.4282 and 0.1769 codes. LP26 has lower whole-lens error on these
controls but remains slower for draw plus readback. These are explicitly
diagnostic, not component-level comparative qualification. Receipts
are in evidence/comparisons/apple-m2-offscreen-{runtime,fidelity}.json.

### Exact native CPU matrix subcomponent

The resolved YCC constructor is compared directly with the pinned
robinWongM/liquid-glass yccMatrix function at source blob
0d97e8d90638bb176c95e07b90efdb4cf15a7cc8. Run
`node scripts/native-matrix-peer.mjs /path/to/pinned/peer`.
Sixty unfilled native calls (two distinct resolved inputs) yield
1,200 independently observed CPU words: LP26 matches all, the peer
differs in 240 words. The isolated minified Node API bundle and timing
control are retained in evidence/comparisons/apple-m2-native-matrix-peer.json.
LP26 also validates operands and encodes half rows; the measured API
path is slower and larger and the cold import-plus-call latency is
higher. No full material or release superiority is inferred.

### Matched unfilled affine operator

The separate native-affine entry avoids loading the renderer and avoids
the unrelated fill and half-packing work when only the unfilled matrix
is requested. The sparse arithmetic preserves the original per-lane
FMA order, including row-specific bias order. The deterministic
regression covers 107,260 input sets, 2,145,200 float32 lanes and every
packed binding, with signed zeros and subnormals included.

The matched pinned-peer control is reproduced using
`LP_AFFINE=1 node scripts/native-matrix-peer.mjs /path/to/pinned/peer`.
The retained receipt has 60 independent native calls (two distinct
input triples), 1,200 words, 12 interleaved warmed timing batches and
12 cold module import-plus-call samples per implementation. LP26
matches all native words, compared with 240 mismatches for the peer;
median operator latency is 0.2822 versus 4.2352 microseconds, median
import-plus-call is 0.4579 versus 0.5037 milliseconds, and isolated
minified bytes are 1,154 versus 1,260. The narrow result is not a
complete material-stage, browser startup or full distribution ranking.

The Rust filled-matrix path uses the corresponding sparse arithmetic
with actual f32 fused multiply-add operations. Reproduce the exact
comparison and optional timing with
`cargo test --test native_affine_sparse` and
`cargo test --release --test native_affine_sparse -- --ignored --nocapture`.
The Apple M2 receipt retains twelve interleaved batches per path,
429,040 calls per batch, and median 217.95 ns versus 15.71 ns for the
previous and sparse filled constructor, respectively. It does not
establish a cross-language peer win or full renderer speed.

### Finite binary16 diamond CPU specialization

The fixed 13-tap half-diamond accumulation avoids array allocations
while retaining the original sampled coordinate sequence, individual
half conversions, addition order and group accumulation order.
Regression controls cover 50,000 kernel calls, 35,024 downsample
output words and complete finite mip chains including odd dimensions
and both base-copy branches. Run
`node --test tests/native-half-diamond-specialization.test.mjs`
and `node scripts/half-diamond-performance.mjs`.

On Apple M2, median kernel latency is 2.2026 to 1.7058 microseconds.
BGRA8 downsampling at 128x64 and 127x65 improves from 30.0076 to
25.5731 ms and 30.2514 to 25.8840 ms; half textures improve from
42.1432 to 39.3794 ms and 43.7687 to 40.9701 ms. These are matched
finite CPU compatibility-route comparisons, not competitor GPU wins.

### Finite half sampler CPU alignment specialization

The exact scalar-lane alignment removes the two temporary lane arrays
and keeps the original Q8/Q16 weight, shared exponent, signed
truncation and ordered accumulation rules. The retained original
source and 200,000 comparisons include edge words, cancellation,
subnormal and extreme finite values, and both bilinear and
trilinear evaluation. Matched M2 CPU timings improve from 136.74
to 127.99 ns and 297.17 to 271.81 ns, respectively. Run
`node --test tests/native-half-align-specialization.test.mjs`
and `node scripts/half-align-performance.mjs`. No peer GPU
performance or full sampling-stage qualification is inferred.

### Standard binary16 rounding fast path

Feature detection selects Math.f16round where available and retains
the original arithmetic on older engines. Every finite positive half
value, every adjacent rounding midpoint and its immediately adjacent
binary64 inputs, with both signs, match the original (253,952 controls
per path). The full finite texture controls reproduce 32,512 output
words exactly. On Node 24.20 / Apple M2 the isolated rounding median
is 60.74 to 23.87 ns. BGRA8 downsampling at 128x64 and 127x65 improves
from 24.05 to 9.22 ms and 25.95 to 9.84 ms. Half-texture downsampling
improves from 37.12 to 25.43 ms and 38.71 to 26.23 ms. Run
`node scripts/half-round-performance.mjs` on a supporting platform.
These are CPU compatibility-path results, not full GPU frame timings.
