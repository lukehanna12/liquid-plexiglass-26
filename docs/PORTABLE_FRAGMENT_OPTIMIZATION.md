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
