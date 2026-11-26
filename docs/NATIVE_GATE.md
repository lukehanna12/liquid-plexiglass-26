# Native completion gate

This gate targets the original 25F80/M2 machine. Do not pool evidence from another build, GPU, display scale or color mode. A one-hour **initial acceptance pass** is a planning budget, not a guarantee of completion. In particular, the 40-source census is finished but the exploratory 12-adapter browser pilot does not yet fulfill the 30-qualified-competitor requirement.

## Before reconnecting
The portable suite, native witness tests, source census and cross-language parity can run without the local Mac. Use the CI artifacts for exact revisions and source evidence. The repository remains private. Do not upload competitor code or proprietary Oracle data to a public site.

## Target session
1. 0-5 minutes: check `sw_vers`, chip and GPU, Xcode SDK and screen capture permissions. Keep standard SDR color and a consistent display scale. Do not downgrade or modify the OS to match.
2. 5-20 minutes: run `bash native/capture.sh` from a GUI session. It compiles a public SwiftUI fixture with the same deterministic source and logical geometry as the browser. The helper is unqualified until run on the target; failed captures, missing permission or dimension mismatches stop the gate. The native screenshot is an integration regression check, never native mathematical evidence or the primary ranking metric.
3. 20-30 minutes: install pinned Playwright, run `LP_DENSITY=2 node scripts/capture-web.mjs` at the actual native density. Verify real Apple GPU compute, direct browser canvas and offscreen output. Use actual browser color settings. Run `npm test && cargo test && node scripts/parity.mjs`.
4. 30-50 minutes: provided the competitor adapters have already been implemented and captured, assemble the full candidate capture set and run `python3 scripts/fixtures.py manifest --density 2` (requires Pillow for ICC conversion), then `python3 scripts/score.py benchmark-output/capture/capture-manifest.json --output benchmark-output/fidelity.json`. Unsupported cases remain incomplete.
5. 50-60 minutes: verify ranking, regressions, public API coverage and scope, then decide whether the site claims can be promoted. Never mark a release as ready simply because the time budget elapsed.

The current native fixture is an authored capture harness, not a verified run. Full benchmark adapters for at least 30 independent implementations, remaining full Rust/WebGPU vector and container cross-parity, and native event/appearance qualification remain engineering work. Therefore total completion in an hour cannot presently be promised.

## Required acceptance
- Native and browser raw frames are aligned, same source hash, color space, density and ROI; both holdout seeds used.
- At least 30 pinned independent competitors provide comparable internal-operator measurements on common native witness inputs; full-suite ranking separately records unsupported or unidentified operations. Optional pixel captures are not a substitute.
- LP26 wins a preregistered primary internal-operator fidelity metric on held-out native witnesses without hiding any material or geometry regressions; report uncertainty, missing comparability and failures. Pixel metrics are secondary.
- Rust and actual WebGPU pipeline tests pass on target. No geometry map resolution dependency over the stated numerical domain; validate actual browser zoom, precision dispatch and final-output redraw. The current f64 fallback is finite, not an arbitrary-precision proof. Real browser canvas qualification, not just shader compile.
- Public behavior coverage gaps resolved or website claim narrowed with owner approval.
