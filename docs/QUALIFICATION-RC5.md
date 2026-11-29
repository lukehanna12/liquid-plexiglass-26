# RC5 qualification | native value semantics and output encoding

Target: macOS 26.5.1 (25F80), Apple M2/G14G. Pinned Oracle remains 9ba14d6e18442cd2b833a64a2983d9783f38d8aa. This is a private research release candidate, not a qualified native replacement.

## Evidence added since RC4

| Check | Measured result |
| --- | --- |
| Native public descriptor probe | Five shape controls, 24 value-semantics controls |
| Original fixed-format witness | 300/300 exact rows across five formats; 100 distinct format/value pairs |
| XR sRGB grayscale grid | 2,047/2,052 exact rows; baseline 1,862/2,052 |
| XR sRGB independent grayscale sweep | 4,095/4,100 exact rows; baseline 3,691/4,100 |
| Independent near-black subset | 2,052/2,052 exact RGB rows |
| XR sRGB alpha sweep | 2,048/2,048 exact rows |
| Extended alpha sweep, XR sRGB and linear XR | 8,192/8,192 exact alpha rows |
| Largest residual across XR sweeps | One 10-bit code |
| Comparative refraction coverage | Six stage-specific source-bound operators, 384 queries per operator |

The standalone Metal output probe was executed on the specified target at source commit 76b410dc83e492878e191c26fc634b3e53c4967e. It generates 16,392 pixels without invoking a native Glass effect. The half/Q13 RGB candidate and half/clamped-alpha candidate are arithmetic models, not sampled rendering tables. Ten grayscale rows retain one-code residuals. Run `node native/verify-xr-encoding.mjs` to regenerate and verify the controls, including the exact residual coordinates. Do not infer active-display or native Glass compositor lineage from this probe.

The browser and Rust value APIs distinguish explicit transparent tint from absent tint, retaining nil tint as a no-op. The high-level diamond renderer no longer allocates the unused prefix integrator by default. Its direct GPU results are compared bit-for-bit against the prefix configuration in the WebGPU quality job. Failed draws invalidate previous readback. The installed npm-package check verifies all three import entrypoints, CPU rendering, runtime shader assets and the private distribution boundary.

## Reproducibility

The quality workflow at source commit 76b410dc83e492878e191c26fc634b3e53c4967e passed all three jobs (run 46321128094). The RC5 packaging workflow checks the assembled tarball in an isolated offline consumer. For source tests run `npm test`, `cargo test`, `npm run check:parity` and `npm run check:package`. The full target qualification runner now includes the XR sweep.

## Open release criteria

The 30-library geometry cohort and six refraction-stage controls do not satisfy 30 complete native-comparable operator suites. The native runtime interaction laws, unrestricted scalar producer, full GPU arithmetic and active-display output chain remain open. Logical geometry and optical mapping are continuous, but finite precision and final output sampling are bounded. Native trackpad gesture coverage is not established. Release qualification remains false. There is no production website change or public package publication.
