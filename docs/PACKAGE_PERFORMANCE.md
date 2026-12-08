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
