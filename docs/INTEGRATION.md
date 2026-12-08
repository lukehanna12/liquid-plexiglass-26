# Integration and technical demonstration

## Logical coordinates
Construct a ContinuousScene from fixed source samples and a logical origin and pitch. Source snapshots are immutable; updateScene replaces the entire source without changing optical geometry or reallocating a compatible renderer. The summed-area integral is allocated only when a large CPU footprint requires it. The high-level diamond optical rendering and canvas APIs default to the direct GPU integrator and do not allocate an unused summed-area buffer. The low-level evaluator retains its explicit prefix integrator for box footprints. The same source samples and diamond operator are used in both cases.

Use Glass.regular, Glass.clear or Glass.identity and glassEffect to define a surface. The explicit defaultGlassEffect counterpart uses a capsule, as observed for the public SwiftUI default shape on five target controls; the original browser constructor retains its rounded-rectangle default. tint(null) is a no-op, not a reset. A default descriptor has no tint; tint([0,0,0,0]) supplies an explicit transparent color. These are distinct native values, exposed through hasTint (Rust: has_tint), even when the authored presentation output is identical. The static untinted AIR background projection rejects explicitly supplied tint, including zero opacity. A viewport specifies physical output width/height, logical origin, density, magnification and final-pixel sample count. Geometric resizing modifies public bounds; display density and magnification do not. For CPU-only or deterministic execution use renderReference or render with an explicit CPU backend. For automatic readback use render; it selects the independent CPU evaluator if WebGPU is unavailable or its precision budget is exhausted. An explicit GPU backend rejects these cases. See PRODUCTION.md for the backend and error contract. The finite f64 domain fails closed rather than fabricating precision.

## Live presentation
Create the canvas renderer once, use draw with the current viewport and pointer state, await idle when verification or synchronized readback is required, and dispose on teardown. A source-size change requires a new renderer. Observe deviceLost and recreate resources after a genuine device loss. Readback is available only for offscreen renderers, after a successful draw; source replacement, a failed draw and resize invalidate the previous frame. Readback rejects frames larger than the device buffer budget before allocating staging memory.

The host supplies the backdrop, content ordering, accessibility and actual UI controls. The library does not capture arbitrary DOM content or substitute for a native AppKit view hierarchy.

## Vector geometry
prepareVectorPath accepts simple, closed, mutually disjoint or nested line/quadratic/cubic outline contours in surface-centered logical coordinates. The fill rules are nonzero and evenodd. Arbitrary intersecting outlines, elliptical CSS corner radii and ambiguous boundaries are deliberately not silently approximated. The SVG helpers support a documented opaque silhouette subset and bounded arc conversion. Rust Path::render evaluates original controls with a footprint-relative numerical tolerance. For WGSL vector readback the unresolved flag triggers a direct CPU retry; exact or ambiguous boundaries may still fail closed. Smooth unions are an authored host approximation, not a recovered native fusion law.

## Reproducible demonstration
1. Run npm test, cargo test and npm run check:parity.
2. Run npm run serve. Open the localhost studio and vary material, appearance, shape and magnification independently.
3. Compare geometry and material at the same logical point using precisionPlan and sample. Demonstrate the direct f64 final-frame path at deep zoom.
4. On the target Mac, run native/qualify.py with the pinned Oracle checkout and isolated Playwright browser. Inspect the machine-readable report and the native source witness identities.
5. Review the source-bound provenance and native witness scope; the independent competitor study is not a release requirement.

The most important interview distinction is that continuous geometry and optical evaluation preserve their mathematical model under magnification. That does not increase the information in a fixed raster backdrop, establish arbitrary-precision arithmetic or prove the full proprietary native compositor.

## Large-world coordinates

Use `rebaseFrame(surface, scene, viewport, state, {anchor, originOffset})` to translate the surface, source, viewport and active pointer together. Source texels and the lazy integral remain shared. `renderRebasedReference` and `renderRebased` evaluate the resulting frame. Rust exposes `Viewport::rebase`, `Viewport::render_rebased` and `Path::render_rebased`; source clones share immutable texels.

The optional `originOffset` is added after removing the common anchor, preserving subpixel viewport motion rather than rounding it away in a large absolute coordinate. This does not recover input precision already discarded by a host or establish arbitrary-precision local arithmetic. Ordinary APIs continue to reject exhausted precision.

The finite half-texture compatibility API exposes nativeHalfBlendBits, NativeHalfTexture, NativeHalfMipTexture, nativeHalfTrilinearBits and nativeHalfDownsample (Rust: half_sampler). The continuous source reconstruction is separate. Explicit half mip sampling supports the recovered fractional LOD model using a two-level exponent alignment. See [the sampler arithmetic](HALF_SAMPLER.md).

The target-specific `nativeMipCaptureBounds` computes the explicit helper's scalar outputs and padded capture rectangle, independently of display density or zoom. `nativeMipSurfaceFlags` applies the low-bit global mip gate; pass `globalMipGate` to `nativeBlurCaller` when that renderer operand is known. The default remains the observed zero control. These APIs do not infer the native global control or arbitrary public renderer inputs.

Rust exposes the corresponding `native_mip_capture_bounds` and `native_blur_caller_with_gate`; `BlurContext::global_mip_gate` must be zero for the observed public offscreen branch, or supplied from measured renderer state for another branch.

For optional identity, separate union namespaces, AppKit-style descriptors and container frames, see [public interface](PUBLIC_INTERFACE.md). Use `renderContainer` for GPU-capable final-subsample composition and `renderContainerReference` for the independent CPU implementation.

## Explicit AIR frame parity

Rust `Effect::render_air_frame(&source, &uniforms, &viewport, source_rect, shadow_offset)` and JavaScript `renderAirFrame` evaluate the same recovered no-bleed operator on original geometry at every final subsample. The supplied uniforms are authoritative (including the face rows), not inferred from public descriptor tint, interaction or face-binding metadata. The host supplies capture coordinates and shadow translation. Output is already premultiplied, including exterior shadow, and must not be multiplied by alpha again. This portable integration is not native derivative or compositor recovery.


## Explicit Oracle-derived optical stages

Use AirMipSource.fromHalfWords(levels) for retained finite RGBA16Float sampling. Each level contains width, height and words (interleaved RGBA binary16); the mip lattice is supplied by the host, not reconstructed from screen density. Rust exposes air_optics::MipSource::from_half_words. Ordinary continuous source behavior is unchanged.

decodeAirBackgroundUniforms(bytes, {layout, edr}) returns uniforms and bleed. Supply bleed to evaluateAirBackground, the optional third argument of the WebGPU evaluator's evaluate method, or renderAirFrame's options. Rust exposes evaluate_background and Effect::render_air_background_frame. The prior no-bleed APIs remain available.

decodeAirForegroundUniforms accepts base80 or sdf128 and an explicit EDR value. evaluateAirForeground and the GPU evaluator's evaluateForeground consume logical point, normal, signed distance, derivative width and field opacity. Rust exposes air_foreground::evaluate and MipSource::evaluate_foreground. The SDF prefix is not automatically interpreted as a public shape or field producer. Compose the returned premultiplied working-space result using explicit host layer ordering. Do not infer a native final-display chain from these operations.


## Resolved CAFilter state

When native filter controls and the current captured LPH template are available, use resolveNativeFilter or renderResolvedFilterFrame instead of manually constructing the packed scalar and matrix fields. Rust has native_filter::resolve and Binding::render. Supply the actual source lattice dimensions, selected Surface scale, current resolved color matrices and Context gamma; the adapter intentionally rejects unsupported displacement transforms and requires explicit auxiliary blur words outside the retained scale. See RESOLVED_FILTER.md.

For exact uniform opaque linear-sRGB scenes, the renderer automatically selects the retained settled Regular capsule profile in its measured geometry domain. Use resolveSceneMaterial (Rust Effect::resolve_scene_material) to inspect the selected descriptor. Other source/material combinations retain the documented portable default.

## Destination-pixel presentation for every frame provider

Use the shared `createFramePresenter` browser adapter (from the root or
`/rendering/frame`) when the host can magnify, resize or pan its display.
It creates viewport-clipped canvas tiles at the current device-pixel phase,
not a single texture sized to the entire enlarged object. It responds to
browser resize, display density changes, visual-viewport pinch/pan and scroll.
Discrete host/ancestor style and class changes are observed. For continuous CSS animation or externally driven geometry, call `invalidate()` when the host transform changes, or `draw()` with the new logical view. The host
must be positioned, have a positive size, and have an axis-aligned positive
uniform transform; rotation, perspective and nonuniform scaling require a
host-specific mapping.

```js
import {createFramePresenter, render} from "@dofinances/liquid-plexiglass-26";
const presenter = createFramePresenter(host, (viewport) =>
  render(surface, scene, viewport, state)
);
await presenter.draw({origin: [0, 0], logicalWidth: 480, samples: 2});
// On state or source changes, call presenter.draw again or invalidate.
// On teardown:
presenter.dispose();
```

The provider may instead use renderUnion, renderContainer, renderShellFrame
(including clock/vector outlines, notifications, app gallery, widgets and
Dock), renderNativeControlFrame, renderWindowGlassFrame, an AIR route, or a
custom extension's per-sample evaluation. All receive the same destination
viewport contract. Reuse evaluators when possible; the adapter deliberately
does not introduce a hidden optical cache or change a native source lattice.
The browser conversion accepts premultiplied linear-sRGB Float32/Float64 or
explicitly encoded straight RGBA8 (Uint8ClampedArray). Native working-space
or EDR output requires an explicit host color conversion before presentation;
this adapter is SDR, not a native EDR compositor. It will not silently scale
an old frame while awaiting the latest generation; the glass layer is hidden
until fresh pixels are ready. Failed frames reject and clear rather than
soften the previous frame. Rendering full large views or rapidly animated
complex layers may be expensive; no universal frame-rate guarantee is made.

`planPresentation` provides the pure planner for custom WebGPU or host
presenters, and Rust's `rendering::frame::plan_presentation` returns the same
tile viewports for existing Rust renderers. Each tile samples the same
logical scene and optical functions at a common screen-pixel phase. The
host supplies a new source if the underlying artwork can be re-rendered at
greater resolution; a fixed photograph or a captured native mip lattice
cannot gain information by zooming. Original native floating-point and
capture semantics remain unchanged. Explicit resource and precision guards
reject rather than silently reduce the requested resolution.

### Continuous-resolution host obligations

Supply the original outline controls for the current logical geometry and font size, not an alpha raster, sampled SDF, normal map, or a polygonized approximation with an undisclosed error. Do not alter logical dimensions or optical size merely to zoom the view. Render the actual destination footprint and invalidate on viewport, density, or transform changes; a host that animates a CSS transform must request the corresponding current frame rather than enlarge stale glass pixels. For supported prepared Bezier paths, the ordinary high-level CPU and GPU rendering routes resolve the analytic field at each final sample. Low-level finite diagnostic vector evaluation and bounded SVG cubic arc exports are not exact arbitrary-magnification routes. See the mandatory acceptance criteria in EVIDENCE_POLICY.md.
