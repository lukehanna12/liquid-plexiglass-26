# Native target evidence reproduction

Magnification neither improves nor degrades intrinsic optical fidelity. Native internal measurements and recovered operators are the primary evidence; final pixels are secondary integration diagnostics. Do not tune coefficients to screenshots.

## Prepared target session

Prerequisites: macOS build 25F80, Apple M2, working GUI and debugger permissions, Xcode SDK, Node 22+, Cargo, Python 3.11+, pinned Oracle checkout at 9ba14d6e18442cd2b833a64a2983d9783f38d8aa, and Playwright 1.56.1 with Chromium already installed. Do not downgrade the OS, bypass permissions or install software in the qualification command.

Run:

```sh
python3 native/qualify.py --oracle /path/to/liquid-plexiglass-oracle
```

The runner has a 50-minute wall-clock budget for its test subprocesses, short preflight checks, and retains individual failures while running the remaining checks. It runs portable tests, Rust/JS geometry, optical, AIR material, analytic vector and explicit mip-context parity, the Oracle's existing public-radius and container-factor reproductions, the standalone output-stage tests, fresh Metal XR target encoding sweeps and public SDK value controls, paired native button endpoint and adaptive-face controls, and actual Apple hardware WebGPU (no forced software backend), including vector and union readback, headed canvas submit/resize/deep zoom, and browser tab zoom. Inspect benchmark-output/native-qualification.json and per-step logs. A successful run establishes only the checks listed there. No screenshots are required. Optional capture remains a secondary diagnostic; actual browser tab zoom is tested with an isolated Chromium extension; visual viewport scaling is CDP-emulated, not a native trackpad gesture.

## Retained evidence limits (not additional release gates)

- Native event timing, adaptive backdrop reduction and private compositor behavior remain bounded or unobserved. Public counterpart coverage and cross-backend parity are evaluated under RELEASE-GATE.md.
- Continuous optical extrapolation justified against measured internal constraints, not invented native coefficients. The explicit native blur helper is now expanded to the zero-input and greater-than-seven-count branches with a Float32 log2 boundary model, exact capture expansion and explicit global-gate predicate. The unrestricted public selection of its operands, native GPU arithmetic and active-display output color stages remain open.
- Actual Apple hardware compute, headed canvas, browser tab zoom and emulated visual viewport validation passed. Native trackpad gestures and active-display final pixel lineage remain unqualified. Finite floating-point fallback is not an arbitrary precision proof.
- The target test workload is bounded after prerequisites. New private native discovery is not an independent release requirement. Do not promote claims beyond the evidence.

The old strict button scalar-invariance probe remains independently runnable as a historical diagnostic; the target runner uses the matched event/no-event verifier, which preserves all exact measured button endpoint requirements and records the contradicted invariance assumption. See NATIVE_INTERACTION.md.
