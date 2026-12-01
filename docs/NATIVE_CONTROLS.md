# Native controls | macOS 26.5.1

## Scope and measured evidence

The normal-size SwiftUI/AppKit control profile is additive to the continuous field renderer. Target: macOS 26.5.1 (25F80), Apple M2 (G14G). The owned-window probe retained 701 graph/window observations in 23 runs, including six enabled slider tap sequences and two cancellation and two selection popup fade traces. Twelve additional owned-button captures span Regular, Clear and Prominent, both appearances and both press endpoints. Their central 264-byte native background bindings and actual foreground color-matrix bytes are retained. Exact binding replay is not equivalent to native displayed pixels.

| Control | Measured behavior | Implementation |
| --- | --- | --- |
| Button | 68.5 x 24 point witness, down/drag-out/reentry/up, exact background bindings and text/overlay/tint matrices | Captured optical endpoints, analytic rounded geometry and explicit host foreground operands. No invented scale bounce. |
| Segmented | 169.5 x 24 point three-segment witness, 56.5 point segment, base and selected-layer stacks, divider suppression and commit on release | Logical rounded shapes and layer composition; equal-width reflow; press tracking and immediate observed selection endpoint. |
| Slider | 240 x 16 points, 6 point track, 20 x 16 thumb, 220 point center travel; bound value updates before animated presentation | Distinct logical value and visual pose, continuous measured tap curve, interruption/reversal, clamped drag, step quantization. |
| Dropdown | Ordinary 94 x 24 trigger and 90 x 82 popup witness, actual Glass popup filter graph, 24 point rows; cancellation and selection have different dismissal profiles | Analytic trigger and popup geometry, measured scalar and matrix profile, continuous popup group fade, deferred selection callback. |

Native slider direct-drag synthetic events did not produce a changed bound value in the attempted traces. Immediate drag tracking, keyboard navigation, cancellation, disabled state rules, right-to-left reflow, reduced-motion behavior, host focus routing and interrupted/reopened menus are explicit portable policies. The observed selected and button press endpoints had no exposed CAAnimation keys; this does not prove zero compositor latency. No unobserved spring or hover pulse is claimed native.

## Timing

Time is in monotonic seconds. Slider tap reaches its measured aggregate endpoint in 0.36 s. Popup cancellation fades to zero by 0.25 s, and selection retains approximately the first 0.09 s before fading to zero by 0.36 s. A menu opens at the logical host open event; the observed 40-70 ms from synthetic trigger to first visible popup includes scheduling overhead, not a recovered animation curve. Selection callbacks are emitted on the first event/tick that advances a completed dismissal. Hosts should dispatch a tick after completion and consume the returned one-shot activation.

The shape-preserving cubic Hermite curves interpolate the aggregate observed timing knots. The in-sample RMS deviations from the raw normalized presentation-position/window-opacity observations are 0.01874 (slider), 0.02426 (menu cancel) and 0.01925 (menu choose). Peak deviations are 0.07608, 0.06138 and 0.05600 respectively. These are normalized progress/opacity differences, **not milliseconds or a claim of private spring recovery**. Timer scheduling, native presentation-frame quantization and probe overhead remain in the observations. See the raw receipt and timing-fit.json.

## JavaScript / WebGPU API

Use the public package entrypoint:

```js
import {
  nativeControlState, advanceNativeControl, nativeControlLayout,
  nativeControlHitTest, nativeControlPose, renderNativeControlFrame
} from "@dofinances/liquid-plexiglass-26";

let control = nativeControlState("slider", { value: .25, steps: 20 });
const rect = [0, 0, 240, 16];
const layout = nativeControlLayout(control, { rect });
const hit = nativeControlHitTest(layout, [190, 8]);
control = advanceNativeControl(control, "down", 0, hit);
const frameLayout = nativeControlLayout(control, { rect, time: .145 });
// scene is the host ContinuousScene; source mips are reconstructed once from
// that input, not from a rendered control. Alternatively pass source explicitly.
const rgba = await renderNativeControlFrame(frameLayout, scene,
  { width: 240, height: 16, samples: 2 }, { backend: "auto" });
```

The supported kinds are button, segmented, slider and dropdown; button styles are regular, clear and prominent. The reducer returns immutable state and one-shot activate/changed flags. The host owns event dispatch, pointer capture, actual accessibility semantics, text/glyph shapes, native window placement and keyboard focus management. Hit regions and pose are available independent of any rendering backend. Menu item and segment disabled indices are supported.

The renderer integrates the analytic logical geometry and optical layers at final output subsamples. The WGSL solid evaluator runs rounded-rectangle coverage and layer compositing; f32-near-boundary classifications are conservatively flagged and resolved with the analytic f64 field, preserving segment seams and exact source-over order. optical evaluation and vibrant matrices use the existing GPU AIR evaluators. All captures are input operands, not rendered bitmap textures. Very high magnification uses the existing precision policy and CPU route, or fails explicitly when requested GPU precision is insufficient. The host can supply its exact resolved background binding instead of the default profile. Source maps are explicitly remapped to host logical extent.

Button label matrices are available via nativeControlForegroundQuery (text), and tint/press overlays consume the measured matrix at the analytically resolved control mask. For popup graph matrices use nativeControlMatrix with the native graph role index; host content mask and sampled/destination operands can be supplied to vibrantColorMatrix or createNativeAppearanceEvaluator. Labels and menu icons are not synthesized. The menu highlight's native Gaussian/monochrome graph and the dark slider thumb's RBDrawingLayer body/shadow are not recovered; the analytic default is a bounded approximation. The regular-dark disabled text alpha is observed; other disabled button text choices are projected. Control-size variants beyond the observed normal size, adaptive native optical parameter selection, arbitrary accent behavior and exact private layer mask geometry remain host projections. The popup CAFilter graph is captured, but owned offscreen rendering produced zero joined menu shader records; its default AIR mapping, source scale, shadow, clamp and bleed operands are explicitly projected. No word-level native menu qualification is claimed. Use a host-resolved binding to replace those defaults.

## Rust API

The public native_controls module provides State, Kind, Style, Event, Input, Key, Motion, LayoutOptions, timing, layout, hit_test, optics, button_matrix, button_text_matrix and render_frame. It uses the same retained timing knots and captured byte/matrix operands, independent Rust timing, layout, hit testing and rendering arithmetic. Projected optical defaults are shared constants, not independent native captures. Host-resolved Binding is accepted by render_frame.

## Reproduction and regression gates

Evidence is under evidence/qualification/native-controls. The probes attach only to owned test application processes. Native capture data, aggregate timing fits and limitations are retained outside the runtime packages; only compact runtime evidence operands are shipped. The native-controls tests, Rust/JS parity and Apple M2 and hosted WebGPU parity scripts qualify the portable implementation. These compare independent implementations, not native framebuffer equality or unrestricted control timing.
