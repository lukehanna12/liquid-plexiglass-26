# RC4 qualification | expanded optical operands

Target: macOS 26.5.1 (25F80), M2 / G14G. Oracle revision: 9ba14d6e18442cd2b833a64a2983f38d8aa.

## Implemented and measured

- Explicit blur caller: 160 retained helper joins and selected scale/blur words, compared with an independent 80-case encoder matrix.
- Static tint graph: 104 retained cases, including explicit zero opacity versus absent tint. Fresh native experiments in two isolated processes reproduced 208 cases, including captured layer counts, scale words and all CAFilter inputs.
- Explicit no-bleed continuous LPH optics: 168 analytical controls and 264 retained caller/tint controls, 432 independent Rust/JS comparisons.
- Native Apple WebGPU: 168 optical queries (7 discarded), maximum color-channel error 1.613e-7 against the f64 model, maximum diagnostic error 2.524e-7. Integrated 192-pixel frame comparison maximum error 1.789e-7.
- Five original pinned uniform inputs decoded via all three supported argument extents. No claim of executed native output identity.
- Source-verified refraction-profile comparison of three additional operator stages, 384 samples each. The 30-repository geometry cohort is not a full 30-repository optical suite.

The native qualification runner includes the fresh tint reproduction, expanded AIR parity, caller-fixture integrity, and Apple GPU frame checks. Portable CI includes the new parity, fixture and WebGPU tests. Exact run artifacts are generated in benchmark-output, not bundled with distribution.

## Remaining original release gates

The Oracle's unrestricted scalar producer, native G14G arithmetic, and runtime display pipeline proofs remain open. The explicit optical path requires supplied native operands; it is not a universal SwiftUI/AppKit renderer. The static tint graph is not native hue or dynamic event recovery. Full multi-stage optical comparison of 30 independent libraries is still outstanding. The numerical field is continuous but uses bounded floating-point arithmetic; arbitrary-precision magnification is not claimed. Release qualification remains false. No production website changes or public package publication are authorized by this candidate.
