# Private production integration and release

This guide defines the supported functional library and private distribution
scope. It does not certify unrestricted native equivalence. See RELEASE-GATE.md for the remaining library gates.

## Installation and consumers

Use Node 22 or newer, Python 3.11 or newer and stable Rust. From a clean
private source checkout:

    npm ci --ignore-scripts
    npm run check:types
    npm test
    cargo test --locked
    npm run check:parity
    npm run check:package
    npm run check:rust-package
    cargo doc --offline --no-deps

Install the pinned Chromium browser separately with
`npx playwright install chromium` for WebGPU checks. The npm package has
no runtime dependencies and contains ESM modules, TypeScript declarations,
the WGSL assets and the local studio. A private npm tarball can be installed
offline using `npm install /path/to/package.tgz`. The Rust crate is
dependency-free; extract the private crate archive and use a Cargo path
dependency on that directory. The source npm and Cargo publication flags remain disabled. A separate quality-triggered GitHub workflow stages and publishes the qualified public npm consumer package as @lukehanna12/liquid-plexiglass-26; it does not publish the Rust crate or private source repository.

For direct browser integration, use `npm run build:browser` from the source
checkout and serve the entire output directory over HTTPS or localhost.
Keep module and WGSL relative paths intact. The browser bundle is ESM;
a CommonJS wrapper is not provided. The source-only verification scripts,
native Oracle and experimental evidence are not required by consumers.
Links to source-only evidence in packaged documentation refer to the
private source repository.

## Backend contract

`render`, `renderRebased`, `renderUnion`, `renderContainer` and
`renderAirFrame` accept an explicit backend policy. In auto mode they
use WebGPU where available and numerically suitable; when the API is
absent or returns no adapter, they use the independent continuous CPU
reference. CPU mode avoids requesting a GPU. GPU mode rejects
unavailable adapters or exhausted GPU precision rather than silently
selecting a different route. Identity and empty-container frames are
transparent and require no GPU. A detected unresolved vector sample
may trigger the existing CPU retry in auto mode; this is not permission
to ignore arbitrary GPU failures.

The canvas renderer and low-level GPU evaluators intentionally require
WebGPU. `WebGPUUnavailableError` identifies an absent adapter or canvas
context. Device request failures, invalid geometry, exhausted numerical
precision, shader errors and device loss are errors, not silently hidden
by a fallback. The host can select the CPU readback API or recreate a
renderer after loss. For canvas, call dispose at teardown; await idle
before synchronized inspection, and readPixels only from an offscreen
renderer after a valid draw. A failed draw, resize or replacement source
invalidates stale readback. Do not reuse a disposed renderer.

## Supported inputs and limits

The public counterparts operate in logical points, with explicit source
snapshots and independently chosen output density and magnification.
Host content, input events, accessibility, actual backdrop capture and
platform window/compositor integration remain host responsibilities.
Unsupported curves, exhausted precision, allocation limits and
unqualified native operands fail closed. The bounded native helpers
consume explicitly supplied parameters and do not infer arbitrary
native compositor or feedback state.

Verified environments: Node and Rust on the portable CI Linux target;
headed Chromium WebGPU on the exact Apple M2/macOS target; Chromium
SwiftShader for software regression checks. CPU fallback is independently
tested without a WebGPU API and with a null adapter. Other operating
systems, browser GPU backends, security contexts and integrations must
be validated by their host. No support claim for arbitrary GPU drivers.

## Private artifacts

After passing the checks, run `npm run build:private-release` on a clean
committed source tree. The output contains the npm tarball, Rust crate,
browser bundle and manifest.json with source commit and SHA-256 of each
file. The private artifact builder itself performs no registry publish, public site promotion or package signing. The separate GitHub npm workflow consumes the successful exact-commit distribution and release receipt, verifies the installed public package, and advances latest-qualified monotonically by the qualified run number. The quality workflow builds and retains the same artifacts
with private repository access controls. Verify manifest hashes before
using or archiving a distribution. The artifact set is source-bound;
bit-for-bit identical archives across unrelated toolchains are not
asserted.

The original optical baseline and all exact approved transformations
remain pinned. The independent native suite is not a substitute for consumer tests.

Release scope is limited to the six gates in RELEASE-GATE.md. The native target reproducer and research receipts establish bounded evidence; they do not require discovering additional private operations before release.

The recovered explicit AIR frame is available in Rust and WebGPU. Both use host-supplied uniforms and capture bounds, evaluate original geometry at each output subsample and return premultiplied working-space values. The private artifact verification and source-bound six-gate qualification are described in FINAL-QUALIFICATION.md.
