# Lossless package performance

The ordinary build, not a particular website, owns these optimizations.

- Continuous AIR and appearance matrices preserve the original leading zero,
  multiplication and addition order, eliminating temporary array reductions.
- Native half and BGRA8 AIR sampling and all four encoded mip formats resolve
  the unchanged coordinates and integer weights once per invocation and share
  them across channels. The single-level BGRA8 blit omits the mathematically
  zero second level contribution. No sample or output is retained.
- All native GPU factories overlap shader-source retrieval with device
  acquisition using the existing bounded, failure-aware loader. Device and
  resource ownership, shaders, validation and dispatch are unchanged.
- The ordinary browser build still uses esbuild's tree shaking, splitting and
  minification, including canonical feature selections. It additionally emits
  portable-fragment-kernels.mjs for the full native distribution and WebGPU
  feature builds. The general and full-coverage WGSL closures and settled
  clock profile are generated automatically from the current source. This
  module has no import graph or network dependency. Its source hashes are
  checked again on registry installation. Existing entrypoints and original
  WGSL assets remain byte-identical to their ordinary build.
- The general linked path is the default. Full-coverage specialization is
  explicit and requires the documented pure sampler, coverage and backend
  conditions. It is not promoted indiscriminately. Future source changes
  regenerate the artifact automatically and must pass the existing GPU tests
  and exact old/new CPU regression tests. Arithmetic changes beyond these
  proven transformations still require independent qualification.

The portable fragment GPU check includes the standalone full-coverage closure,
  with 1,179,648 exact comparisons per tested backend. Its standalone timing
  is not a like-for-like comparison with the mixed-coverage batch. The CPU
  benchmark is opt-in via LP_BENCH=1; deterministic equivalence tests run
  automatically in the ordinary test suite. No fixed timing assertion is
  imposed on heterogeneous hosted machines.

These optimizations do not reduce samples, dimensions, precision, geometry,
or retained native qualification. The website's measured GPU completion and
browser animation-frame interval are separate: a site-owned compositor,
DOM layout, display refresh rate and browser scheduling may limit cadence.
No universal 12 ms animation-frame guarantee follows from this release.

## Shared integer GPU execution

The library's common GPU source loader applies a source-only transformation
to the complete recognized half-alignment function in AIR, the standalone
half sampler and the compositor. It evaluates the four integer lanes
together, retains invalid-word handling and performs the same signed
integer accumulation. The AIR sampling body also shares spatial addresses,
loads and Q16 weights across the four channels in the same invocation.
No texture samples, output pixels, or frames are retained.

Exact original body matching is required. A future changed arithmetic
body is not rewritten; its qualified source executes unchanged. All
unchanged shared kernels automatically inherit the transformation, even
when a new caller uses them. The raw shader assets and original receipts
remain byte-identical. The ordinary library acquisition and browser bundle
use the same transformation, and the existing GPU CI lanes run independent
old/new comparisons and interleaved timings. The transformation does not
depend on viewport, website, a specific material or a user-provided cache.


The new performance witnesses compare identical source inputs using GPU timestamps where available. Timings are not fixed CI thresholds.

## Future-incorporation contract

The browser build inventories every native shader asset, including new
assets added later, and records the raw and prepared SHA-256 and whether
a qualified rewrite applied. The shipped raw shader remains unchanged;
the shared loader applies the same idempotent transformation at runtime.
The architecture tests check the inventory against the actual source
and verify that native GPU compilation modules use the common loader.
A synthetic future caller demonstrates that a new consumer of an
unchanged integer operator inherits the rewrite. Unknown shader arithmetic
remains untouched rather than being optimized by speculative algebra.
Portable optical specialization is independently generated on each build,
and is selected only for its documented input contract. All historical
qualification remains mandatory; the integer and sampling tests are
additional, not replacements.

Fresh local measurements on the exact reviewed source compare 1,048,576
alignment and sampling result words over Metal and SwiftShader, with
zero differences. Apple GPU medians for the isolated alignment witness
are 0.071542 ms versus 0.038438 ms and for the full native half-source
witness 0.418000 ms versus 0.193063 ms. These are separate operations,
not additional gains to the earlier Themes frame timings.

## Rust shared sampling

The native CPU implementation now shares half-texture LOD preparation,
per-level spatial addresses and Q16 weights across RGBA. The encoded
BGRA8, BGRA8 sRGB, BGRA10 XR and BGRA10 XR sRGB families likewise share
the existing coordinate and integer-weight preparation. Public half mip
generation shares weights, and the public single-level BGRA8 blit borrows
the validated source rather than copying it. These are ordinary runtime
paths, including future consumers of the same samplers; no caller-specific
performance mode is required.

The Rust scalar and vector-valued sampling tests run in normal cargo test
qualification, including fractional LOD, odd dimensions, clamped UV,
finite signed half endpoints, encoded XR boundaries and output words.
An opt-in serial release-profile benchmark (LP_BENCH=1 cargo test
--release --lib shared_ -- --nocapture --test-threads=1) records nine
paired measurements per family. The prior implementation is retained
for source integrity and the scalar encoded reference is compiled only
in tests. No new persistent sample or output cache was introduced.

## Prepared vector topology

The ordinary JavaScript prepared-path constructor owns a deeply frozen copy of the original controls. Its topology classification is retained in a weakly keyed internal record and reused by every field consumer with the matching fill rule. The public raw-contour path still validates and classifies mutable input on each call. Neither nearest points nor optical samples are cached. Union render setup also calculates its footprint budget once per frame. These changes preserve the same classification and query arithmetic; cached and uncached field results are compared exactly in the ordinary test suite. Stationary-root seeding and tangent-derived normals are separate numerical accuracy changes, not claimed as byte-identical optimizations of the earlier solver.

## Source-owned native control preparation

The finite native capture catalogs are now decoded once on first use. The
ordinary JS and Rust control routes clone the unmodified captured byte
template before per-call sanitization and patching. JS also prepares the
finite static color-matrix records once, returning a distinct owned array
to every caller (including disabled and adaptive edits). Native face rows
are constructed directly as half words when the destination is an ABI
binding, avoiding the previously redundant decode/re-encode round trip.
The same float32 arithmetic, half rounding and renderer validation remain.

The cache is limited to immutable source-owned records; it cannot retain
user-provided faces, geometry, source images, sampled values, frames or
mutable outputs. Future additions to the capture catalog automatically
inherit template preparation. No viewport-specific or site-owned behavior
is introduced. Exact predecessor comparisons, source review chaining,
native feedback replays and the existing complete CI gates remain mandatory.

The M2 warm setup benchmark compares six interleaved pairs on the exact
reviewed source: 11,200 binding calls per measurement take 321.187 ms
versus 127.060 ms; 36,000 static matrix queries take 275.769 ms versus
49.570 ms. These are CPU setup improvements, not whole-frame timing
claims. See the source-bound receipt at
`evidence/optimization/control-package-performance/receipt.json`.
The hosted cold browser job retains its original commands and gets a
30-minute budget after the ten-minute runner limit cancelled the full
SwiftShader check on Quality run 382.

## Frame-local control rendering (v6)

The post-v6 package retains the new slider paint, toolbar opacity and popup
viewport findings. It prepares the finite 256-code slider opacity transport
table using the original half codec (including signed-zero handling); all
caller colors are still processed on demand. Immutable control layouts reuse
their ordered solid-layer groups and matrix descriptors within a frame.
The ordinary package-owned source and immutable optical layout also reuse
the per-frame optical binding and surface; explicit host bindings retain
their lookup, and mutable caller inputs retain the prior preparation path.

Clipped menu selection finds the first and last admitted sample coordinates
by binary search on the original sample lattice. The same half-open clip,
coverage, row-major query order, Gaussian quadrature and flush boundaries
are retained. Unclipped and mutable clips continue full scanning. CPU
solid-stack and final group composition replace temporary four-lane arrays
with the identical scalar operations and the same final float32 stores.
No intermediate layer is rounded early.

Rust performs layer classification once per frame, defers each wrapped
layer's matrix preparation until its first nonzero coverage, and reuses
the original matrix rows and slider thumb foreground operands. Button
matrix setup is also frame-local. Hit testing avoids traversing rows
outside the native clip. The test-only predecessor functions are an exact
extract of the reviewed v6 source; the provenance checks bind the extract
to that source. These are ordinary package paths, not site-specific modes.
No raster, sampled values, arbitrary user inputs or animation frames are
persistently cached. All previous evidence and gates remain.

The interleaved M2 timing receipt records an isolated slider solid-stack
reduction from 582.050 ms to 219.180 ms per six frames (62.3%).
Four complete JavaScript slider frames take 47.770 ms versus 29.148 ms.
Four Rust glass-segmented frames take 94.286 ms versus 26.305 ms, and
button and glass-toggle frames also improve. Other routes are neutral or
mixed under concurrent qualification load; no universal speedup is claimed.
The exact predecessor comparisons cover 32,256 JS float32 words and
26,880 Rust float64 words, alongside the native paint/viewport witnesses.
See `evidence/optimization/control-render-performance-v6/receipt.json`.
