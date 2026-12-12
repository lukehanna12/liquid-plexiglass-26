# Portable fragment specialization

This is a portable host-integration optimization, not a new native fidelity
claim. The unmodified AIR and appearance compute assets remain available.
The canonical rendering/webgpu namespace exports linkPortableFragmentKernels,
which selects the reachable WGSL declarations at build time and binds the
explicit host texture-sampling function lpHostSource. It has no runtime
network, source installation, cache, precision or geometry dependency.

The default retains the general evaluation path. The opt-in optimize:true, opaqueOnly:true
variant emits only the full-coverage kernel; the caller must guarantee
shape.z == 1.0. The shadow branch cannot execute on that domain. The
blur distribution and appearance kernels remain unmodified. An attempted
constant-index unroll was rejected after SwiftShader found bit differences. Unsupported shader ABI changes fail closed.

The Apple Metal 3 and SwiftShader tests compare the full linked modules,
pruned general closure and optimized linked kernels on the same device, including all four color lanes, four
diagnostic lanes and four status lanes. 16,384 deterministic queries each
exercise fractional coverage, fully covered surfaces and vibrant color.
The retained Apple and SwiftShader 917,504-word receipts have zero differences; the interleaved
AB/BA dispatch timings measure isolated kernel execution, not website FPS.
The same comparison is included in the hosted shell GPU qualification.

A consuming application can import the linker and clock profile through
the package at build time, link the shader declarations once, and emit
the resulting source in its own application bundle. This avoids loading
the full root browser distribution and qualification-only compute
entrypoints during page initialization. Host-owned sampling, capture,
geometry, interaction, compositor and output format remain explicit.
No reduction in spatial or temporal resolution is authorized.

## Aggregate operand lowering

The optimizer now lowers the portable distribution helper from a full
AIR query to its two required vectors, inlines pure lane extraction
into the existing dynamic vibrancy loop, eliminates the provably
unreachable full-coverage guard, and reuses a source sample inside
one invocation only if both UV and LOD bit patterns are identical.
All dot products, ordered blur updates, final mixes, validity tests,
and native-half entrypoints remain unchanged. The sampler purity
contract is essential. No texture or render result is cached.

The rules match source structure and automatically run when a consumer
requests the qualified optimized closure. The ordinary package build
emits both mixed-coverage optimized and opaque-only source from each
new revision. The general reference closure remains available; unknown
helper contracts are not guessed. A changed full-coverage ABI fails
closed. The registry consumer verifies the generated variants.

The release GPU check compares five paths (full, general, retained
prior optimized, new optimized, and new opaque-only) with both an
analytic sampler and an independently constructed eight-level real GPU
texture. It compares all output/diagnostic/status words of AIR and
vibrancy in the supported domains. The two local backend receipts
record 6,553,600 comparisons with zero differences in total. Timing
is interleaved on the same device; hosted timing is descriptive, not
a universal performance guarantee. Native finite paths are not
silently substituted, and these are not new native equivalence claims.

## Bounded opaque RGB and packed appearance

The linker now exposes two separately opted-in, portable feature families:
* opaqueRgbSource: the full-coverage AIR evaluator with unit source alpha,
  finite canonical nonnegative source RGB in [0,65504], finite intermediate
  calculations, and outer/holding interpolation factors in [0,1].
  It preserves the diagnostic and status lanes, removes redundant unit-alpha
  arithmetic, skips the second pure sample only when its weight is zero,
  and skips the finite face matrix only at zero opacity. Callers must
  establish the source contract, canonical zeros, and finite products.
* packedAppearance: the original appearance operation with prepacked
  four-component rows and biases, retaining the dynamic dot-product loop.
  A separate diagonal operation is admitted only for unit-alpha source and
  destination, unit opacity, identity alpha row, zero cross terms, no
  clamp, and canonical nonnegative RGB, scales and biases in [0,1].

Both are emitted by the ordinary full/WebGPU browser build in the
opaqueRgb artifact export. Existing general, optimized and opaque
entrypoints remain unchanged. These additional assumptions are not
inferred from a viewport, website, or GPU vendor. Consumers must select
the qualified variant only when the producer establishes its contract;
otherwise they use the existing general or opaque path. Future source
revisions regenerate the variants automatically. Changes to the guarded
arithmetic fail closed and require renewed qualification. No render
result, geometry, or optical sample is retained between invocations.

The independent GPU check compares 65,536 queries per backend, including
zero face opacity, zero source channels, mixed holding, refraction,
nonzero LOD and all result/diagnostic/status words, plus full packed
and diagonal matrix returns. The local Apple Metal and SwiftShader
receipts contain 2,621,440 equal 32-bit words in total.

The paired integration measurements retain all samples from two 40-draw
runs for each viewport. Both implementations used the same device,
textures, geometry, render target and GPU timestamps; optional optical
sample caching was disabled. The LP26 output hashes matched the prior
LP26 output in each run. Pooled medians beat the legacy comparator at all
three sizes, but margins are narrow and the first desktop run lost.
The mobile viewport is desktop Apple GPU emulation, not a physical phone.
The integration measurement is not a claim of universal GPU performance
or native render-state equivalence.

## Source specialization and shared render targets

Two previously downstream-only host integration optimizations are now
provided through the ordinary root and rendering/webgpu entry points, and
as a small standalone, source-bound browser module
`portable-fragment-host.mjs`.

* `specializePortableFragmentSources(linked, routes, {sourceContract:
  "opaque-rgb-texture"})` emits named concrete-source evaluator functions
  directly from the **current** linked `evaluateOpaqueRgbSource` body.
  Only source calls are replaced. Each named sampler takes the unchanged
  UV and the original LOD plus the explicit bias, preserving addition
  ordering. The original generic evaluator remains available. The caller
  selects a concrete sampler only when the full-coverage bounded opaque RGB
  contract and source routing equivalence are established. The sampler must
  be texture-backed, pure for the invocation, and parity-qualified for the
  actual producer and backend. Host-specific texture ownership, exposure,
  density, coordinates, source selection, fallback and transitions are not
  absorbed into LP26. Unsupported bridge/argument signatures fail closed.
* `sharePortableFragmentOutputs(linked, {outputType, outputs, fragments})`
  factors each existing vec4 fragment entry into one color computation and
  emits both the original single-output entry and a shared multiple-render-
  target entry. Each target receives the same pre-format color. Use only for
  identical rasterization, coverage, draw order, input resources, and
  independently preserved hardware blend/quantization. The caller owns
  pipeline attachment configuration and device limits; no target may sample
  the output of the other target in the shared pass.

These transformations contain no site names, fixed optical constants,
renderer-specific material tags, geometry, cached images, or duplicated
native evaluator equations. Ordinary builds distribute them from current
source, and the shell GPU qualification exercises newly generated variants
on every release. Native developments therefore flow through the current
canonical evaluator automatically; changed source ABIs, exact output
differences, or distribution-integrity failures require requalification.
The source and browser APIs remain equivalent. General fallback paths remain
unchanged. No generic assumption about performance or native equivalence
is introduced.

The expanded check retains the original analytic opaque-RGB/appearance
comparison (65,536 queries, 1,310,720 words). It adds two independently
generated opaque mipmapped textures with varied source selection and LOD
bias (65,536 queries, 2,621,440 compared words) and a separate two-pass vs
shared-pass actual render attachment check (10,496 BGRA8 bytes and 20,992
RGBA16F bytes), exercising discard, independent hardware blending and the
current optical evaluator. Apple Metal 3 and SwiftShader local runs passed
all comparisons: 7,864,320 words and 62,976 attachment bytes in total.
An additional exploratory analytic source with varying bias found 640
differing 32-bit color words on Metal; that domain is explicitly excluded
from concrete-source admission. Mathematical equivalence alone is not
sufficient to certify backend rounding. The current DoFinances integration
must separately reproduce its admitted shaders byte for byte and retain
the site-level reference tests.

No change was made to the finite native sampling arithmetic, resolution
policy, analytic geometry, temporal state, or optical fidelity rules.
