# Ready-to-use browser interface

LP26 now offers an additive, dependency-free DOM host layer at
`@dofinances/liquid-plexiglass-26/ui`. The root package exports the same
factory. The existing native state, layout, optical, reference, WebGPU,
Rust, composition, and evidence APIs remain available.

```js
import { ContinuousScene, createLP26UI } from "@dofinances/liquid-plexiglass-26";

const scene = new ContinuousScene(1, 1, [.2, .4, .6, 1]);
const ui = createLP26UI({ scene, coordinateRoot: document.body });
const slider = ui.slider(document.querySelector("#slider"), {
  value: .4,
  onChange(value) { console.log(value); }
});
const toggle = ui.glassToggle(document.querySelector("#toggle"), {
  value: true,
  ariaLabel: "Enable effect"
});
await Promise.all([slider.whenIdle(), toggle.whenIdle()]);
// When the real optical backdrop changes, supply its new immutable scene.
// ui.setScene(newScene);
// On unmount: slider.dispose(); toggle.dispose(); or ui.dispose();
```

Use a real backdrop scene in production, with its coordinates matching the
coordinate root, or an explicit logical origin per mounted view. The uniform
example is only a uniform test backdrop, not an automatic screen capture.
Browsers do not expose arbitrary composited page pixels to this library.
The host supplies its source and content, not the rendering equations.

## Component routes

* All eight native control kinds plus the separate command menu: button,
  segmented, glassSegmented, toolbarSegmented, slider, dropdown, toggle,
  glassToggle, commandMenu. The generic control method accepts the same kinds.
  Button styles remain regular, clear, and prominent.
* Glass surfaces, unions, containers, and transition poses: glass.
* Shell widget, apps gallery, Dock, notification and window appearance.
* Clock: requires a host-resolved glyph run at the requested optical size.
  Optional glass is the portable glass field over this supplied glyph path,
  not a recovered clock-specific compositor.
* frame and shell: host-provided frame or layout factories for advanced
  and future routes, using exactly the same presentation lifecycle.

Views own their DOM, interaction dispatch, focus/accessibility semantics,
render scheduling, and teardown. Existing low-level APIs remain available,
including captured binding and native geometry overrides. Notification state
is event-driven through dispatch. Dock resize/magnification helpers and
apps content callbacks use portable host policies. DOM text, labels, content,
spacing policies, and keyboard bindings are authored integration behavior,
not evidence of native typography, shell behavior, or native compositing.

## Fidelity and performance contract

The adapter imports canonical renderers and reducers directly; never copy
material equations, shader constants, geometry, native interaction curves,
or fidelity corrections into this layer. The same current engine changes
therefore flow through the mounted controls after package update.
Continuous geometry is evaluated at the actual destination pixel lattice,
with the canonical tiled presenter and no intentional downsampling or
scaled optical raster. Optical pixels are freshly evaluated when inputs
change; the renderer's existing exact source/mip and GPU optimizations
remain in use. Identical immutable scenes do not invalidate. Animation
liveness follows the canonical state/curve endpoints. Scheduling coalesces
pending presentation requests without altering an individual frame's
sampling; intermediate display frames can be skipped when rendering is slow.
The previous complete frame remains visible during same-lattice replacement;
geometry changes hide stale frames. The presenter still rejects unsupported
precision or budget. This is a presentation policy, not an optical cache.

Explicit destination extents bound the displayed pixels; use outset when
rendering beyond the control box. This is SDR browser presentation and
does not certify native foreground typography, arbitrary live backdrop
capture, HDR, native clock composition or real-time GPU throughput.
The wrapper does not change native evidence or research closure.

## Qualification

Run npm run check:types, npm run check:package, node --test
tests/turnkey-interface.test.mjs tests/presentation.test.mjs, and
node scripts/check-ui-browser.mjs and LP_UI_BACKEND=gpu node\nscripts/check-ui-browser.mjs (Playwright Chromium installed). Both browser\nroutes are mandatory in the portable CI lane.
The inventory test fails when NativeControlKind changes without corresponding
adapter coverage. Existing source-review baselines remain intact and the
additive successor binds exact changed and added files. Future new component
families require explicit adapter admission and tests; improvements to
existing canonical operations need no duplicated implementation.

The browser test covers CPU and WebGPU presentation, keyboard interactions,
identical-scene invalidation, disposal, and exact same-backend canvas
comparisons across controls, shell routes, unions, containers, transitions,
window activation, generic frames, and host-resolved clock glyphs. Run
LP_NATIVE=1 LP_UI_BACKEND=gpu node scripts/check-ui-browser.mjs on Apple
silicon for a hardware-only run. The retained Apple Metal 3 witness compares
24 tiles / 410,400 RGBA channel bytes across 22 mounted cases. These are
same-backend presentation comparisons, not native framebuffer equivalence.
Timings in evidence/qualification/turnkey-interface/apple-metal3.json are
observed single-run end-to-end milliseconds, not latency guarantees or
proof that all routes achieve display-refresh throughput.

## Full audited public Liquid Glass interface

The 26.5 SDK inventory is unchanged: 59 portable target declarations,
seven framework/type witnesses and one explicit forward compatibility
property. The mounted API accepts canonical Glass values and their
equality/tint/interactive operations, shape descriptors and identity/union
keys without reimplementing them. The row-by-row mounted route map is
in evidence/turnkey-public-interface.json.

- ui.glassEffect: native default capsule, supplied shapes including
  original vector paths, optional identity/namespace and union/namespace,
  material values, transition and presence modes, automatic pointer
  dispatch or explicit Interaction. ui.glass retains the older rounded
  rectangle default. Host sizing can use DefaultGlassEffectShape.
- ui.glassEffectContainer: members and optional SwiftUI spacing, including nil.
- ui.glassEffectView, ui.glassEffectContainerView: AppKit-style
  descriptors, content, radius, tint, regular/clear and zero-default spacing;
  effectIsInteractive remains a forward compatibility property.
- ui.glassButton, ui.glassProminentButton, ui.appKitGlassButton:
  public style constructors including explicit Glass overload, accessible
  host button actions, and explicit resolved AppKit bezel radii.
  ui.button retains the specialized native-control implementation.
- ui.toolbar: canonical shared-background visibility, fixed/flexible
  spacer boundaries, plain/prominent appearance, bordered flag and tint
  descriptors. Ordered entries and geometry of each visible group
  (keyed by its first item ID) are explicit host inputs. Content is a
  host DOM node. This does not recover native toolbar placement, accent
  resolution or generic SwiftUI framework behavior.

The augmented browser suite compares 44 mounted cases and 47 tiles
(516,384 RGBA channel bytes) on both canonical CPU and WebGPU routes.
The particular test vector path requires canonical precision-safe
automatic fallback; forced GPU rejects it. No fallback is used to bypass
shader/device errors. The hardware witness is preserved separately from
the earlier 22-case witness. The new source successor preserves both
prior reviews and the original source baseline.

## Native geometry and live destination zoom

When a host supplies native title advances, the mounted segmented control
uses the canonical AppKit intrinsic item geometry. Browser-measured text
advances remain a portable fallback, not a native font observation.
Optional clock alignment uses the recovered native flush calculation.
Clock glass paths retain original curves in surface-centered coordinates,
and SVG foregrounds retain the original local glyph controls.

The mounted presenter tracks actual destination geometry, including
transform animation and sibling layout movement, and waits for the current
destination lattice rather than reporting a stale prior frame. The default
advanced presenter behavior is unchanged; continuous geometry tracking is
opt-in there. Scene coordinates are logical relative to the supplied
axis-aligned coordinate root, not scaled CSS screen coordinates. Browser
pinch/page zoom, DPR and uniform CSS scaling affect destination density,
not optical geometry. Notification drag distances also remain logical.

The mounted browser suite now includes 46 cases and 94 exact rendered
tiles (564,848 RGBA channel bytes), with a nonuniform source at actual
1x, 1.25x, 8x, 64x and 1000x mounted zoom, a transform-animation refresh,
and a 1,000,000x analytic destination plan. No source texture, field,
glyph or final image is deliberately resampled to a lower resolution.
Forced GPU precision violations still reject; auto may select the existing
CPU evaluator. The presenter rejects oversized/unsupported destinations.
No literal unbounded floating-point or browser compositor precision claim
is made. Arbitrary rotated, skewed or nonuniform CSS transforms are outside
the axis-aligned uniform destination contract. Host-resolved native glyphs,
color operands, toolbar geometry and explicit captured bindings remain
necessary where the repository has not recovered their producers.
