# Liquid Plexiglass 26

Private, standalone reconstruction of macOS Tahoe Liquid Glass. A continuous logical-space optical field with two independent implementations: Rust (f64 reference and CPU library) and WebGPU (WGSL compute and fragment pipelines). The original Oracle remains authoritative for native evidence.

**Status: 0.1.0-rc.6 private standalone release.** Qualification is governed solely by the six-gate contract and the source-bound verification workflow. Target: macOS 26.5.1, build 25F80, Apple M2/G14G. Private source and distribution artifacts remain scoped to the source repository; a separate quality-triggered workflow publishes the qualified public GitHub npm package. No site deployment is performed.

## Start from the private source checkout
- Node 22+; Rust stable; Python 3.11+. Install pinned development dependencies with `npm ci --ignore-scripts`.
- `npm test`, `cargo test`, `npm run check:parity`, `npm run check:types`, `npm run check:package`, `npm run check:rust-package`, `cargo build --release`
- `npm run serve` then visit http://127.0.0.1:3000 in a WebGPU browser (localhost secure context).
- Browser CI: `npx playwright install chromium`, `node scripts/gpu-check.mjs`.
- Portable internal timing: `npm run bench`.

## Browser API
```js
import { Glass, glassEffect, ContinuousScene, createCanvasRenderer } from "./web/index.mjs";
const source = new ContinuousScene(2, 2, [0.1,0.2,0.3,1, 0.5,0.2,0.1,1, 0.2,0.5,0.1,1, 0.7,0.8,0.3,1], {step:[400,300]});
const surface = glassEffect({id:"toolbar",rect:[20,30,260,64],shape:"capsule",glass:Glass.regular.interactive()});
const canvas = document.querySelector("canvas");
const renderer = await createCanvasRenderer(canvas,source);
renderer.draw(surface,{density:devicePixelRatio,magnification:1,samples:2});
await renderer.idle();
// On teardown:
renderer.dispose();
```
Tint absence is preserved independently of RGBA values in both libraries. An explicit transparent tint is not the native-equivalent value of no tint. All optical distances use logical points. Input pixels are linear RGBA; the display fragment encodes sRGB. Set the canvas backing dimensions explicitly (CSS dimensions multiplied by output density). Use `render` for premultiplied linear float readback; `sample` for individual logical samples. Identity emits transparent coverage. A fixed raster source has finite information; the geometry and optical mapping are evaluated independently of display density. The f32 GPU precision, path budgets and sample integration limits are explicit. The canvas and readback APIs use a footprint-relative coordinate precision heuristic and a direct f64 fallback at deep zoom. The studio redraws on physical output size changes. Explicit common-anchor rebasing via rebaseFrame, renderRebasedReference and renderRebased (Rust: Viewport::rebase and render_rebased) prevents large-world cancellation. Higher local precision beyond f64 remains outstanding.

The [mandatory continuous-resolution contract](docs/EVIDENCE_POLICY.md#mandatory-continuous-rendering-acceptance-criteria) prohibits intermediate raster optical fields, including host glyph masks used as distance or normal sources. Prepared vector paths retain original controls; continuous smooth-curve normals are evaluated from the original tangent. Ordinary frame routes use the shared analytic vector solver before optical evaluation. Explicit native finite replay, diagnostic GPU vector queries, finite SVG arc approximations, unsupported topology and finite numerical range have separate scope.

## Rust
```rust
use liquid_plexiglass_26::{Scene,Interaction,public::{Glass,PublicShape}};
let scene=Scene::new(1,1,vec![[0.2,0.4,0.6,1.0]],[0.,0.],[1.,1.]).unwrap();
let surface=Glass::REGULAR.interactive(true).surface([0.,0.,120.,60.],PublicShape::Capsule,Interaction::default()).unwrap();
let rgba=surface.evaluate(&scene,[60.,30.]).unwrap();
```
No runtime Rust dependencies. The low-level API accepts explicit native-mode fields, source sampling, material rows and interaction state. Rust and JavaScript execute independently to make numerical comparisons meaningful.

## Explicit native optical operands

The no-bleed AIR route is separate from the authored presentation profile. Supply an immutable mip lattice, normalized capture coordinates and the observed optical uniform words. The continuous evaluator supports the recovered inner/outer refraction, shadow, mip distribution, face and shadow matrices, holding tone, clamp and EDR scale. For example, with caller-supplied native data:

    const uniforms = decodeAirNoBleedUniforms(bytes, {layout:"sdf272", edr:1});
    const source = new AirMipSource(levels);
    const result = await renderAirFrame(surface, source, uniforms,
      {width:320, height:64, origin:[0,0], samples:2},
      {sourceRect:[0,0,640,480]});

The output is premultiplied working-space RGBA, not display-space pixels. This route uses analytic geometry with final-pixel quadrature, not native fragment derivative emulation. It does not infer missing private uniform producers. Rust exposes the same full frame route via `Effect::render_air_frame`; both use supplied uniform rows and host capture geometry. The original browser presentation remains unchanged. See [RC4 qualification](docs/QUALIFICATION-RC4.md) and [final release qualification](docs/FINAL-QUALIFICATION.md).

## Explicit output and vector tools

The low-level library includes signed extended-sRGB transfer, standalone ColorSync parameter evaluation and fixed-format output encoding diagnostics. These are separate from the production presentation path and do not select native runtime display state. See [output contract](docs/OUTPUT_COLOR.md). Rust vector rendering and JavaScript vector/union WebGPU readback evaluate original controls at each final pixel footprint. The [integration guide](docs/INTEGRATION.md) describes source updates, precision and reproducible demonstrations.

## Private package distribution

Run `npm pack` from the source checkout and install the resulting local tarball in your consumer project. Import the public entrypoint as `@dofinances/liquid-plexiglass-26`, or use its `reference` and `webgpu` subpaths. Serve the bundled WGSL files alongside their importing modules; the package is ESM and its GPU entrypoints use runtime asset URLs. The source-only evidence and verification harness are not included in the private npm distribution. The source tarball remains private. The separate qualified GitHub npm workflow publishes the public consumer package as @lukehanna12/liquid-plexiglass-26 on https://npm.pkg.github.com, advancing latest-qualified only after trusted exact-commit qualification and independent installed-package verification. TypeScript declarations cover all four package entrypoints. See [private production integration](docs/PRODUCTION.md) for backend policies, installation checks and source-bound artifact assembly.

## Evidence and limits

The overarching research objective is complete native render-state equivalence across space, time and interaction for the pinned native target, excluding authored extensions. Track the immutable baseline and remaining operation-level uncertainty in the [native recovery ledger](docs/NATIVE_RENDER_STATE.md). A passing release is not proof of research closure. See the [Pass 35 non-certification report](docs/PASS35_NON_CERTIFICATION.md) for the final independent audit of the pinned research revision.
- [Scoped release gate](docs/RELEASE-GATE.md)
- [Pinned no-regression baseline and non-native register](evidence/release-baseline.json)
- [RC6 qualification](docs/QUALIFICATION-RC6.md)
- [RC5 qualification](docs/QUALIFICATION-RC5.md)
- [Native-first optical and resolution contract](docs/EVIDENCE_POLICY.md)
- [Architecture and coverage](docs/ARCHITECTURE.md)
- [Native target evidence reproduction](docs/NATIVE_GATE.md)
- [Internal numerical and performance controls](benchmarks/README.md)
- [Oracle witness manifest](evidence/oracle/manifest.json)
- [Site provenance](evidence/provenance.json)

The private Oracle is not a universal native renderer. Do not infer global exact pixel equivalence from finite internal witness tests, or infer unrestricted native equivalence from CPU/GPU parity. The independent competitor study is preserved on the [comparison-matrix branch](https://github.com/lukehanna12/liquid-plexiglass-26/tree/comparison-matrix) and is not a library release requirement. All release claims are gated by evidence.

## Target qualification

After preparing the pinned Playwright browser and the exact Oracle checkout, run `python3 native/qualify.py --oracle /path/to/liquid-plexiglass-oracle` on 25F80 / M2. The bounded run checks measured native parameters, portable parity and hardware WebGPU, and writes a machine-readable report. Passing it reproduces retained evidence; private research limits are not separate release gates. The six-gate release contract is defined in docs/RELEASE-GATE.md. See [native gate](docs/NATIVE_GATE.md), [rc.3 qualification evidence](docs/QUALIFICATION.md), and the historical [rc.2 checkpoint](docs/CHECKPOINT.md).

The [finite native RGBA16Float sampler](docs/HALF_SAMPLER.md) now reproduces retained mixed-tap, exhaustive weight-grid and dyadic exponent controls, odd half mip hashes, and independent fractional-mip native controls. It is an explicit compatibility path, not the continuous logical optical field.

The explicit native blur helper now supports the zero-radius/secondary operand branch and distinguishes the alignment cap from the reported mip count. See [native blur helper](docs/BLUR_HELPER.md).

## Recovered appearance and resolved adaptive material

Use `vibrantColorMatrix`, `buttonVibrantLayer`, `tintVibrantLayer` and `keyFillHighlight` (Rust `native_appearance`) for explicit recovered appearance math with host-resolved operands. `createNativeAppearanceEvaluator` evaluates the same operators on WebGPU. `nativeRegularCapsuleEffect(options, notification)` consumes resolved native luminance in the bounded capsule geometry domain, without the authored presentation rim. See [native appearance scope](docs/NATIVE_APPEARANCE.md).

The [resolved native filter handoff](docs/RESOLVED_FILTER.md) exposes the retained v5 scalar relations and independent LPH ABI packing/decoding on both backends, including per-frame host-resolved material feedback.

The [automatic material selector](docs/AUTOMATIC_MATERIAL.md) now uses the recovered settled Regular capsule lattice directly for supported uniform grayscale scenes, with no output-density dependence.

## macOS shell supplements

See [macOS shell supplements](docs/SHELL_SUPPLEMENTS.md) for the pure native host clock font, top-right notification states, Apps gallery, blank small widgets and Dock layers. The supplement includes explicit native evidence boundaries and portable fallback profiles.

## Window activation supplement

General inactive-window Regular/Clear backgrounds, explicit captured active/inactive bindings, host-driven commit transitions and optional continuous appearance mixing are available in both backends. The native endpoint evidence, all portable assumptions and the parity/release checks are documented in [docs/INACTIVE_WINDOW.md](docs/INACTIVE_WINDOW.md). The original APIs and prior release gates remain intact.

### Native controls

Normal-size segmented controls, Glass buttons, drop-downs and sliders now have an additive native-evidence state/layout/rendering API in both backends. See [Native controls](docs/NATIVE_CONTROLS.md) for measured profiles, timing qualification, host integration and bounded projections.

## Authored extensions

Original custom Liquid Glass features belong to the separately opt-in `extensions` namespace, not the native-fidelity implementation. See the [extension authoring contract](docs/extensions/README.md). [Mosaic](docs/extensions/materials/mosaic.md) is an adaptive RGBA clock-text tint extension, available through the explicit materials namespace in JavaScript, Rust and WebGPU. Native default imports and browser distribution remain unchanged.

## Ready-to-use browser components

See [the turnkey browser interface](docs/TURNKEY_INTERFACE.md) for the additive
`createLP26UI` factory, mounted controls, shell components, and source requirements.
