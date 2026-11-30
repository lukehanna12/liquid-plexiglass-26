# Internal benchmarks and native regression controls

The competitor study is retained in the [comparison-matrix branch](https://github.com/lukehanna12/liquid-plexiglass-26/tree/comparison-matrix). This branch retains the source-bound internal A/B controls, native witnesses and portable performance tests required to preserve the library's fidelity and runtime quality.

Run `npm run bench` for logical CPU throughput; run `python3 scripts/fixtures.py prepare` for deterministic native and browser scene fixtures. Native capture is a secondary integration diagnostic, not a replacement for native internal evidence.

## Fidelity-preserving shader optimization probe

The candidate specializes the zero-footprint diamond point sampler by retaining the original source-cell rebasing, index clamping, hat weights, accumulation order and tap positions, eliminating only the general integration/prefix branch. A WebGPU A/B probe injects the candidate shader in a separate browser page, compares complete float32 compute outputs and RGBA8 frame bytes with the pinned production shader, and times queue completion. The production shader now adopts this specialization after exact A/B agreement on both Apple M2 and SwiftShader; original source and receipts are retained. Two interleaved Apple M2 viewport tests show lower median completed draw time. The initial small-viewport hardware timing was noisy and is retained as well. CI timing is software GPU only, not Apple hardware qualification.


### Compact browser distribution

Run LP_BUNDLE=1 node scripts/point-specialization-check.mjs after installing pinned esbuild and Playwright. Set LP_NATIVE=1 on the exact Apple M2 target. The source and generated package expose the same entry-point export sets and use byte-identical WGSL files. The A/B harness validates adapter identity, positive exact control counts and equal output lengths. Report resource bytes and request count separately from completed draw times; neither establishes comparable cold startup against peers.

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


The original native face, lattice, affine and production transformation receipts remain in `evidence/optimization/`, `evidence/qualification/` and `evidence/release-baseline.json`. The corresponding source baselines are retained here and checked by `tests/release-baseline.test.mjs`.
