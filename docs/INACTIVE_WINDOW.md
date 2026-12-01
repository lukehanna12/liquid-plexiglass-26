# Window activation | macOS 26.5.1

The library now includes general Regular and Clear inactive-window optical backgrounds, explicit native active/inactive bindings, host-driven activation state, and an optional continuous appearance transition in Rust and WebGPU. Window activity is not the same as interactivity, disabled controls, Identity glass, or shell-subdued materials. The existing default APIs remain unchanged.

## Native evidence

Owned two-window probes on Apple M2 / macOS 26.5.1 (25F80) recorded 286 model and presentation layer observations across 22 configurations. Key and main window state was checked at each observation; the probe application stayed active. Controls include AppKit and SwiftUI, both styles and appearances, compact and large geometry, tint, interactive glass and multiple solid backdrops. Eight additional CARenderer traces retain 152 exact CPU-copy/mapped-buffer/encoder joins, including eight central 264-byte background bindings at a realized 240 x 48 point capsule. These are actual native bindings, not screenshot fits. The exact capture data, source probes and trace procedure are retained under evidence/qualification/window-activation. The trace uses the existing target-locked shell-materials trace helper. It does not attach to a system service or establish final WindowServer pixel equivalence.

Observed inactive state: inner refraction and the complex execution branch remain; outer refraction, shadow, SDR gradient and holding tone are suppressed; blur distances are zero and all native CAFilter blur opacities are one. The resulting packed blur weights are (1,0,0,0). Face opacity is one, saturation is one, and clamp is one. The observed inactive blur radii match the existing public Regular and Clear radius equation for all 22 configurations. The actual inactive radius word at the 240 x 48 capture is 0.8 for Regular and 2 for Clear at the selected scale 0.25. The active radius differs and Clear's active source map also differs. The native face constructor exactly reproduces all 48 captured inactive half words from the captured scalar and fill operands. Base SDF vibrancy opacity becomes zero, while the matrix is retained and the text layer remains. The measured dark red tint at opacity 0.4 retains a tint layer whose inactive matrix matches the previously captured static tint graph; the active tint matrix is different.

The immediate post-focus snapshot can still contain the old material graph. The next run-loop-delivered samples switch to the new optical state and the native model/presentation samples carry no layer animation keys. Some adaptive face inputs continue changing later. These observations establish a state switch and finite settled endpoints, not the timing or easing law of final display presentation. Deactivation of the entire application, disabled controls and simultaneous non-key/main window states were not independently measured.

## API

JavaScript:

```js
import {
  Glass, glassEffect, nativeWindowCapturedBinding,
  windowActivationState, requestWindowActivation, commitWindowActivation,
  renderWindowGlassFrame, renderInactiveWindowFrame,
  windowGlassForeground, windowGlassForegroundQuery
} from "@dofinances/liquid-plexiglass-26";

const surface = glassEffect({
  rect: [0, 0, 240, 48], shape: "capsule", glass: Glass.regular
});
// Supply a fixed AirMipSource and its logical extent, independent of display density.
const sourceRect = [-16, -16, 320, 160];
const active = nativeWindowCapturedBinding({
  style: "regular", scheme: "dark", active: true, sourceRect
});
const inactive = nativeWindowCapturedBinding({
  style: "regular", scheme: "dark", active: false, sourceRect
});
let state = windowActivationState(true);
state = requestWindowActivation(state, false);
// The host's appearance transaction callback supplies its own revision.
state = commitWindowActivation(state, state.revision);
const frame = await renderWindowGlassFrame(surface, source, viewport, {
  sourceRect, active: active.uniforms, inactive: inactive.uniforms,
  activeBleed: active.bleed, inactiveBleed: inactive.bleed,
  inactiveWeight: Number(!state.committedActive)
});
// Any supported shape and logical geometry, with the bounded default profile:
const other = await renderInactiveWindowFrame(otherSurface, source, viewport, {
  sourceRect, face: resolvedInactiveFace // optional actual CAFilter face scalars
});
const foreground = windowGlassForeground({
  style: "regular", scheme: "dark", active: state.committedActive, tintOpacity: .4
});
// Pass this query to the existing WebGPU native appearance evaluator, or use
// windowGlassForegroundLayer for the independent continuous CPU operator.
const query = windowGlassForegroundQuery(foreground, "tint", hostOperands);
```

Rust exposes matching operations under `window_appearance`: `inactive_window_profile`, `inactive_window_uniforms`, `native_window_capture_bytes`, `native_window_captured_binding`, `WindowActivation`, `window_appearance_weight`, `window_glass_foreground`, `window_glass_foreground_query`, `window_glass_foreground_layer`, `render_inactive_window_frame`, and `render_window_glass_frame`. The existing Effect geometry is reused. The host can supply exact active and inactive optical bindings, bleed and shadow offsets; the default inactive endpoint can be derived from the active binding while preserving its inner geometry and source mapping. The explicit resolved path supersedes fallback selection.

A host with the matching native source may omit the source remap from `nativeWindowCapturedBinding` (Rust passes None). The original bytes are defensive snapshots. The working decoder normalizes only inactive infinite auxiliary operands and the zero-height dead outer envelope, exactly as the existing shell binding adapter does. It does not reinterpret or overwrite raw evidence. For a different source, pass the actual logical extent or construct an explicit resolved binding using the existing native filter interface.

## Precisely bounded non-native decisions

| Decision | Scope |
| --- | --- |
| Default inactive face selection | Clear light/dark and Regular compact/large scalar constants are measured; the default Regular compact profile uses a settled mid-gray control. Actual adaptive backdrop selection, fill color conversion beyond measured extended-sRGB controls, arbitrary tint hue, and the interval between 64 and 64.5 points are not inferred. The compact/large cutoff is an extension of existing measured public geometry evidence. Host-supplied face operands or complete bindings bypass these defaults. |
| General geometry | Existing continuous public inner-refraction relations are extended to the supplied geometry; native f32 amount and inverse-height words are projected at the same boundary as the retained native bindings. The complex branch was captured at the 240 x 48 size; its use on other geometries is an extension. All original analytic/vector fields are retained. |
| Source transport | Standalone logical reciprocal-extent map, default selected Surface scale 0.25 and SDR EDR 1 are explicit host conventions. An actual native capture, source mip lattice, selected scale, transform, EDR and live feedback producer are not inferred. Supplied resolved operands override the conventions. |
| Disabled lanes | Zero/one finite neutral operands replace dead optical lanes in the general inactive projection. They are not claimed to be the private packed bytes; exact captured bytes remain separately exposed. |
| Active terminal blur ramp | Native active captures contain a terminal zero-width interval with weights (1,.5,0,-.5) and distances (-d,-1,0,0). The continuous limiting step is evaluated analytically; the exact equality tie uses the left-side convention. That tie is an assumption, not a recovered hardware NaN rule. Other active degenerate intervals, including f32-collapsed intervals, still fail closed. |
| Activation scheduling | The request/commit revision protocol and stale-event rejection are host policy. No fixed transition time, hover/focus event dispatcher or animation curve is claimed. |
| Optional smooth transition | The supplied inactive weight linearly mixes independently evaluated premultiplied endpoint colors at the same final samples. This is an explicitly authored interpolation, not recovered WindowServer animation. The host drives timing and may reverse it or use the observed discrete commit route. |
| Foreground | Base vibrancy visibility and the retained matrix are native-derived. The inactive static tint fallback is bounded to the measured graph; active or other tint matrices may be supplied explicitly. Native SDF foreground mask selection, layer order, content glyphs, tint hue and actual compositor sequencing remain host-resolved. |
| Resource and precision policy | Existing sample/pixel bounds and float64/f32 routing are retained. A two-endpoint transition shares the aggregate allocation/sample limit. Neither endpoint uses a resized optical raster. |
| Numerical scope | Exact native binding bytes, native scalar/half-word construction and continuous recovered AIR algebra are retained. CPU, WGSL and source transport parity do not assert unrestricted native half-fast-math or final framebuffer equivalence. |

All optical geometry and source reconstruction are evaluated in logical coordinates at actual output subsamples. Density and magnification affect only final sample placement and precision dispatch. The linear endpoint mixture commutes with final sample integration; neither pass is a cached or rescaled optical image. The same logical point is checked at magnifications 1 through 1,000,000. An unsupported precision range is rejected instead of silently reducing detail.

## Release checks

The exact capture and state evidence, native half-row constructor, active/inactive route, interruption handling, foreground graph, source/geometry immutability, sampling budgets, zoom, typed and installed-package consumers, independent Rust/JS parity and actual Apple M2/WebGPU parity are regression checked. The portable and WebGPU CI jobs run the new parity scripts in addition to every pre-existing gate. The private distribution remains private; no public registry publication is introduced.
