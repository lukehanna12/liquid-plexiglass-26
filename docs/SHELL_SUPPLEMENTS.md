# macOS shell supplements

The five supplemental component families are available from the ordinary private package entry point and the Rust `shell` and `clock_font` modules. They are separate from the original Liquid Glass public-interface inventory. No application artwork, widget content, notification data, desktop image or Apple font file is distributed.

## Evidence and boundaries

The [standalone release contract](RELEASE-GATE.md) applies unchanged: use the strongest applicable retained evidence and preserve exact native operands, with the unobserved private producers and host UI policies explicitly distinguished. The five supplemental families use the same native evidence floor as the original core, not universal native framebuffer equivalence. See the [operation-level applicability audit](../evidence/qualification/shell-supplements/applicability.json).

The target is macOS 26.5.1 build 25F80, Apple M2 / G14G. The preserved original Oracle clock record and fresh local CoreText/AX measurements are in `evidence/qualification/shell-supplements/` in the private source repository. AX establishes realized logical bounds and hit regions, not the native compositing graph. Apple's user guides establish public behaviors, not numerical animation parameters.

| Family | Target-supported observations | Explicit portable or host-resolved decisions |
|---|---|---|
| Lock Screen clock font | Oracle records the .SFNS family and weight 0 in five configurations; system UI API resolves .SFNS-Regular. Seven native point sizes establish optical-size selection. | The caller supplies arbitrary text and point size; CoreText shapes it. Font fallback is native host behavior. No generalization of LoginUIKit glass effects is asserted. |
| Notifications | Owned compact banner: 344 x 57 points; 50-point top offset, 16-point settled right margin. Observed ingress and eventual disappearance. Public banner/alert, expand and dismiss endpoints. Native notificationCenter and forceSubdued background bindings, both appearances. | Layout beyond measured card, corners, stack offsets, hover hit areas, button visuals, drag threshold, easing, timing, X-close dissipation, timeout scheduling and event ordering. X-close 440ms/scale is explicitly the prior DoFinances authored fallback, not a native measurement. |
| Apps | Installed bundle com.apple.apps.launcher opens the Spotlight gallery. One 844 x 577-point realized panel: native AX search, button, divider, category, gallery, scrollbar and thumb geometry; Back, Search, More roles and Applications placeholder. Native large nonadaptive Regular, shadow excluded, interaction disabled, content lensing enabled, from the Spotlight callsite. | control colors, corners, reflow, selected slot, scroll law and host catalog matching. No native private Spotlight indexing or ranking. |
| Desktop widgets | Four on-screen basic-square host geometry observations: 180 x 180-point host, 164 x 164-point content, 8-point inset. Automatic/full-color/monochrome appearance settings documented by Apple. Native widgets and forceSubdued background bindings, both appearances. | Radius, mapping focus and style to the captured variants, and scaling outside the observed size. Actual content-dependent native rendering and desaturation are not inferred. |
| Dock | Installed target: 46-point tile, 59-point Dock list thickness, 21-point separator hit width. Public bottom/left/right positioning and resize/magnification controls. Native dock medium background binding, both appearances; ten owned horizontal/vertical geometry controls preserve optical scalars. | Logical size ratios extrapolated from one measured state; separator stroke (distinct from hit area), corners, magnification falloff and resize clamping. The measured Dock had magnification disabled; no native magnification curve is established. |

The component profiles deliberately distinguish **measured geometry**, **public state semantics**, **portable visual defaults** and **host-resolved native operands**. All four shell background families now use captured native operands, rather than authored flat fills or generic Regular coefficients. The twelve selected bindings are preserved byte-for-byte; 111 CPU-to-mapped-to-encoder joins and the corresponding graph controls are in the separate shell-materials receipt. Native app callsite selection is corroborated statically for Dock, Notifications and Apps, not joined to a live compositor event. Widget selection remains a portable mapping. The original core optical operators execute the captured coefficients; this does not certify the complete native shell appearance. The source-provenance registry identifies assumptions by exact source and anchor. No private producer or whole-shell framebuffer equivalence is implied.

Official behavior references:

- [Notifications](https://support.apple.com/guide/mac-help/mh40609/mac), [Notification Center](https://support.apple.com/guide/mac-help/mchl2fb1258f/mac)
- [Apps](https://support.apple.com/guide/mac-help/mh35840/mac)
- [Desktop widgets](https://support.apple.com/guide/mac-help/mchl52be5da5/mac)
- [Dock](https://support.apple.com/guide/mac-help/mh35859/mac), [Desktop & Dock settings](https://support.apple.com/guide/mac-help/mchlp1119/mac)

## Pure clock text

See [Native clock scale](NATIVE_CLOCK_SCALE.md) for the expanded small-size geometry and optical graph qualification, strict current-size plan, and optional bounded two-master path. The original seven-control qualification below is preserved as historical evidence.

Use the included host tool on the target Mac:

```sh
printf '12:34' | swift docs/native/clock-font.swift 63 > clock-run.json
```

Pass any single-line UTF-8 text and any positive supported point size. The tool invokes the system UI font API, rather than looking up the private string .SFNS directly (that incorrectly returns Times New Roman on the target). CoreText chooses the optical axis at each requested point size; the observed range is 17 to 96, including the clamped small and large sizes. The host emits only the requested glyph run, native metrics and original line/quadratic/cubic controls, not a font file or an atlas. Unsupported color-bitmap glyphs fail rather than silently rasterize. Fallback glyph runs are identified by font name.

```js
import {clockFontRequest, clockFontPaths, clockFontSVGPaths} from "@dofinances/liquid-plexiglass-26";
const request = clockFontRequest("12:34", 63);
// Send request.text and request.size to the included macOS host tool.
const glyphs = clockFontPaths(hostRun, [40, 100]); // baseline origin
const svgPaths = clockFontSVGPaths(hostRun, [40, 100]);
```

Each glyph is filled separately using its nonzero winding outlines. A host can center the original controls in a prepared vector path for the core glass field if desired, but the font itself is pure geometry with no mandatory glass, outline, shadow or background. The Rust `ClockRun` / `ClockGlyph` types accept the same host-decoded data and `clock_font_paths` preserves the same controls. Non-macOS hosts must supply the resolved outlines from an authorized macOS host. This is a font adapter, not a redistributed font.

## Notifications

```js
import {notificationState, advanceNotification, notificationLayout,
  notificationPose, applyNotificationPose, notificationDragPose,
  notificationHitTest, renderShellFrame} from "@dofinances/liquid-plexiglass-26";
let state = notificationState("banner", 3);
state = advanceNotification(state, "show");
state = advanceNotification(state, "arrive");
state = advanceNotification(state, "hover");
const shell = notificationLayout(state, {screen:[0,0,1710,1107], scheme:"dark"});
const hit = notificationHitTest(shell, pointerX, pointerY);
state = advanceNotification(state, hit === "close" ? "close" : "press");
const posed = applyNotificationPose(notificationLayout(state),
  notificationPose(state, progress, 344, 57));
const frame = await renderShellFrame(posed, scene, viewport);
```

Hosts own event delivery, timers, accessibility, actual activation callbacks and text/content. Banner expiry is an explicit event, with a portable hover/press pause policy. Alerts ignore timeout. Group click expands, subsequent activation opens content through the host. Close, swipe, timeout, action and clear remain separate causes. The portable drag pose accepts explicit displacement and threshold; use measured host poses when available. Native timing is not established by the retained AX observation timestamps.

## Apps, widgets and Dock

```js
import {appsGallery, searchApps, desktopWidget, dockLayout, dockResize,
  dockMagnification, renderShellFrame} from "@dofinances/liquid-plexiglass-26";
const gallery = appsGallery({scheme:"dark", rect:[0,0,844,577],
  slots:[{rect:[50,130,70,70],selected:true}]});
const results = searchApps(hostCatalog, "photo", null);
const widget = desktopWidget({scheme:"light", active:false, style:"automatic"});
const dock = dockLayout({orientation:"left",tileSize:46,length:500,
  separatorFractions:[.25,.75],scheme:"dark"});
const nextSize = dockResize(46,[5,0],"left",16,128);
const iconSize = dockMagnification(46,92,18,100);
```

The returned layouts have ordered glass/solid layers and independent logical regions. Apps provides the panel, search and adjacent button surfaces, divider, selected category, scroll thumb and selected slots. Back, Search and More controls include portable analytic vector marks; the observed Applications placeholder has a logical text region. Supply label glyphs, app names and actual catalog content as host foreground content; no app artwork is built in. Native system-symbol outlines and colors are not recovered. Widgets are blank by design. The Dock provides glass plus separators; the resize hit region is independent of the narrower visual line, with no density-based snapping. The host supplies its actual length and separator fractions, and can override corner radius or replace the default layer using `shellLayer` and `shellLayout`.

Rust exposes `desktop_widget`, `apps_gallery`, `search_apps`, `dock_layout`, `dock_resize`, `dock_magnification`, `NotificationState::advance`, `notification_layout`, `notification_pose`, `notification_drag_pose` and `apply_notification_pose`. Layout and render structs are independent from the browser implementation.

## Rendering and native-resolved extension

`renderShellFrame` renders the ordered glass and solid layers at each final logical subsample and composes premultiplied source-over before integration. The existing qualified WebGPU or CPU glass renderer supplies the optical fields; foreground rounded rectangles, annuli and strokes are evaluated analytically on the host. Rust independently implements the same composition. The only sampling grid is the final output; a point-space resize or magnification never scales an optical raster. Finite geometry, viewport precision and total sample budgets reject exhausted arithmetic.

Shell-specific layers use the captured background variants by default. The generic custom glass layer continues to use the portable Regular profile. The exported `nativeShellMaterial(kind,scheme)` returns the original 264 bytes defensively; `nativeShellBinding(kind,scheme,sourceRect,edr)` adapts the binding to the host source extent and normalizes only inactive singular operands. The exact raw capture remains intact. The default SDR convention is EDR 1. The source adapter integrates a fixed immutable linear source into a mip pyramid, independently of output density; this is not a recovered native backdrop producer. Hosts can supply `nativeSource = {source,sourceRect,edr}` with actual native mip operands. For a matching original capture, set `mapping:"captured"` to retain the exact native displacement words instead of replacing them with the host reciprocal-extent map. `nativeShellCapturedBinding` exposes the original logical capture bounds and observed CABackdropLayer scale (0.5 for Dock, 0.25 for the other families) with the original displacement words. Neither the source extent nor the live backdrop producer is inferred from these finite measurements. The source remains independent of the output sampling density. `resolved[id]` continues to override the selected binding with a current native state. Rust exposes equivalent `ShellMaterial`, `source_from_scene` and `render_layers_native` APIs. Both backends retain host-supplied geometry, analytical coverage and ordered source-over integration. No private foreground shader selector, live backdrop capture, notification timing curve or compositor equivalence is inferred.

The same owned native layer graphs contain a single `vibrantColorMatrix` filter on a CASDFLayer in each captured profile. Twelve exact 80-byte float32 matrices (six unique) and clamp 1 are exposed by `nativeShellVibrancy(kind,scheme)`. `nativeShellVibrancyQuery` supplies the existing WebGPU appearance evaluator and `nativeShellVibrantLayer` evaluates the equivalent continuous CPU algebra. Rust provides `ShellMaterial::vibrancy` and `vibrant_layer`. The caller explicitly supplies coverage, sampled premultiplied color, destination and hue policy because the graph's backdrop-aware and hue flags were null. This is not an inferred mapping to the foreground buttons, separator or widget glyphs. The default portable foreground remains unchanged when no host binding is supplied. The 72 additional appearance parity cases exercise the actual captured matrices on the continuous CPU and WebGPU paths.

### Explicit native foreground within a shell frame

Bind a shell solid layer to its actual host-selected graph profile, coverage and source. The renderer evaluates the captured matrix at each final sample, composing over the current destination before integration. A supplied `PreparedPath` replaces the default mask with its original world-point line, quadratic or cubic controls, including the selected winding rule. No raster glyph cache or visual fitting is used. The path control hull must lie within the layer's declared bounds, with at most 1024 segments. The caller specifies LOD, coverage opacity and hue policy; no private selector is inferred.

```js
const q = appsGallery({scheme:"dark"});
const foreground = {
  "apps-search-ring": {
    profile:"apps", source:hostMipSource, sourceRect:hostSourceRect,
    lod:hostLod, opacity:hostOpacity, preserveHue:hostPreserveHue
  }
};
const frame = await renderShellFrame(q, scene, viewport, {
  backend:"gpu", foreground
});
```

The example is a host-selected application of the measured matrix, not proof that the private Spotlight search icon uses that exact mask and layer order. For a host-provided glyph or control path, include `path: preparedOriginalOutline` in the binding and select a solid layer with the corresponding bounds. Native font outlines can likewise be provided by the included host shaping adapter. Rust exposes `ShellForegroundBinding`, `render_layers_foreground`, `render_layers_native_foreground`, `render_layers_captured` and `render_layers_with_foreground`. In both backends no binding leaves the ordinary portable foreground intact. The core appearance evaluator is used directly, and the opt-in WebGPU evaluator is disposed at the end of the frame.

See [native material capture and replay](../evidence/qualification/shell-materials/README.md) for the target-locked evidence and limitations.

## Verification

The private source tests compare 199 independent Rust/JS controls and test all four widget states, three Dock orientations, scale and separator geometry, Apps reflow and search, notification state/pose/drag behavior and original font outline transport. The target-native test checks seven CoreText optical-size controls and the Apple hardware WebGPU regression compares 42 representative shell frames, including both appearances, a nonuniform source, direct resolved foreground composition and exact captured displacement maps using synthetic half/BGRA8 inputs. The GPU checks prove backend parity of the supplied layer model, not native shell visual equivalence. See `native/verify-shell-font.mjs`, `scripts/shell-gpu-check.mjs`, and the source-bound evidence receipt.

## Pass 30 resolved shell interfaces

See [Pass 30 handoff](PASS30_HANDOFF.md) for the complete coverage matrix, quantitative observations and unresolved producer boundaries. The opt-in resolved shell layout, hit routing and Apps grid accept explicit host inputs; the aligned clock plan accepts host-resolved tab-free placement metrics and original glyph geometry. These do not replace the existing portable defaults or establish native timing, automatic state selection or system composition.

### Pass 30 strengthening

See [PASS30_STRENGTHENING.md](PASS30_STRENGTHENING.md) for the guarded settled crowded Dock producer, notification intrinsic and public occurrence adapters, observed Apps viewport mode, square widget host adapter, owned clock counterexamples and independent qualification. These opt-in producers preserve the prior portable and explicit resolved interfaces; they do not recover unrestricted native shell layout or compositor state.
