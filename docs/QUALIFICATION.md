# Target qualification | 0.1.0-rc.3

The clean target session on macOS 26.5.1, build 25F80, Apple M2/G14G and SDK 26.5 completed all 15 then-defined checks for commit dde285f0282a0f296b66256203dd3faed9854044 in 89.97 seconds. CI run 46187644932 passed all three jobs. The later public API probe adds 5 native default-shape comparisons and 17 native equality controls; the portable descriptor additions are tested separately. See the exact [machine-readable evidence](qualification-rc3.json).

## Verified scope

| Category | Evidence |
| --- | --- |
| Native public blur radius | 52 exact cases |
| Native container factors | 8 baseline plus 17 scale-grid cases, all exact |
| Geometry, material and public semantics | 1,526 Rust/JS comparison cases across seven suites |
| Target hardware compute | 270 optical queries and 60 AIR-background queries |
| Target vector and union | 24 resolved vector queries, 2 boundary rejections, 128 union samples |
| Target display sampling | Headed canvas submit/resize and direct 1e6 magnification; actual tab zoom 100/125/150/100%, CDP visual viewport 1.5 |
| Standalone output | 297/300 exact repeated fixed-format rows, remaining three one-code residuals |
| Comparative geometry | 40 pinned sources scanned, 30 source-bound operators verified, six distinct mathematical models |
| Public SDK values | Five exact default-shape path-element comparisons and 17 equality controls |
| Packaging | Private npm tarball consumed from an isolated directory; Rust release build |

The 1e6 magnification test evaluates the original logical field with finite f64 arithmetic rather than magnifying a stored glass frame. Browser tab zoom and CDP visual scale are measured separately. None of these checks establishes arbitrary-precision arithmetic, final displayed pixel equality, or native event behavior.

## Release decision

Keep the research release candidate and the DoFinances project status unchanged. The full comparative suite, native G14G equivalence, unrestricted public scalar producers, and actual output-management lineage are not proved. The geometry comparison is against recovered AIR real arithmetic, not a full native runtime benchmark. No ranking or universal superiority claim is certified. The standalone output controls do not close the actual native Q chain.

Reproduce the current source with the [native gate](NATIVE_GATE.md), which now also runs the public surface probe. The source is private; neither npm nor Cargo publication is enabled.
