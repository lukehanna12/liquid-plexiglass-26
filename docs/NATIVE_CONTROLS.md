# Native controls | macOS 26.5.1

## Scope and measured evidence

The normal-size SwiftUI/AppKit control profile is additive to the continuous field renderer. Target: macOS 26.5.1 (25F80), Apple M2 (G14G). The owned-window probe retained 701 graph/window observations in 23 runs, including six enabled slider tap sequences and two cancellation and two selection popup fade traces. Twelve additional owned-button captures span Regular, Clear and Prominent, both appearances and both press endpoints. Their central 264-byte native background bindings and actual foreground color-matrix bytes are retained. Exact binding replay is not equivalent to native displayed pixels.

| Control | Measured behavior | Implementation |
| --- | --- | --- |
| Button | 68.5 x 24 point witness, down/drag-out/reentry/up, exact background bindings and text/overlay/tint matrices | Captured optical endpoints, analytic rounded geometry and explicit host foreground operands. No invented scale bounce. |
| Segmented | 169.5 x 24 point three-segment witness, 56.5 point segment, base and selected-layer stacks, divider suppression and commit on release | Logical rounded shapes and layer composition; measured leading divider inset, equal-width reflow; press tracking and immediate observed selection endpoint. |
| Slider | 240 x 16 points, 6 point track, 20 x 16 resting thumb, 25 x 20 held thumb, 220 to 215 point center travel; bound value updates before animated presentation | Distinct logical value and visual pose, continuous measured tap curve, fitted continuous thumb shadow, measured press/release geometry, interruption/reversal, native-cell-qualified clamped drag, step quantization. |
| Dropdown | Ordinary 94 x 24 trigger and 90 x 82 popup witness, actual Glass popup filter graph, 24 point rows; cancellation and selection have different dismissal profiles | Analytic trigger and popup geometry, size-dependent scalar family and replay-qualified shader operands, backdrop-aware selection row, continuous popup group fade, deferred selection callback. |

Native slider direct-drag synthetic events did not produce a changed bound value in the attempted traces, including 136 new process-targeted observations in both schemes. Eight subsequent direct NSSliderCell tracking runs succeed in both appearances at centered and four-point-offset grabs, including motion beyond the track. Keyboard navigation, cancellation, disabled state rules, right-to-left reflow, reduced-motion behavior, host focus routing and interrupted/reopened menus are explicit portable policies. The direct cell calls qualify tracking arithmetic and logical thumb dimensions, not the complete native pointer dispatcher. The observed selected and button press endpoints had no exposed CAAnimation keys; this does not prove zero compositor latency. No unobserved spring or hover pulse is claimed native.

## Timing

Time is in monotonic seconds. Slider tap reaches its measured aggregate endpoint in 0.36 s. Popup cancellation fades to zero by 0.25 s, and selection retains approximately the first 0.09 s before fading to zero by 0.36 s. A menu opens at the logical host open event; the observed 40-70 ms from synthetic trigger to first visible popup includes scheduling overhead, not a recovered animation curve. Selection callbacks are emitted on the first event/tick that advances a completed dismissal. Hosts should dispatch a tick after completion and consume the returned one-shot activation.

The shape-preserving cubic Hermite curves interpolate the aggregate observed timing knots. The in-sample RMS deviations from the raw normalized presentation-position/window-opacity observations are 0.01874 (slider), 0.02426 (menu cancel) and 0.01925 (menu choose). Peak deviations are 0.07608, 0.06138 and 0.05600 respectively. These are normalized progress/opacity differences, **not milliseconds or a claim of private spring recovery**. Timer scheduling, native presentation-frame quantization and probe overhead remain in the observations. See the raw receipt and timing-fit.json.

The expanded thumb uses continuous outer geometry sampled from a SwiftUI-hosted NSSliderCell, with separate press and release envelopes and a separate measured glass-material crossfade. The 20 x 16 point resting thumb expands to 25 x 20 points, reaching full geometry by approximately 0.175 s, with material settling by 0.205 s. Release returns the geometry and opaque material by 0.175 s. Both track presses and thumb grabs initiate lift; a quick release reverses from the current pose. Native direct cell tracking reproduces the observed value and grab-offset arithmetic with 220 to 215 point travel. An ordinary programmatic value assignment is immediate; callers may opt into animated set with animate: true (Rust Input.animate). Earlier standalone AppKit nominal-wait size samples have bounded timing uncertainty, not exact timestamp equivalence.

## Native interaction and lift qualification

Ten owned-window traces in both appearances, retained with five probe sources in evidence/qualification/native-controls/interaction, contain 266 segmented observations, 470 standalone slider observations, 214 SwiftUI cell/lift observations and 38 programmatic value observations. The segmented witness uses a normal 169.5 x 24 point Picker. Pressing the selected segment does not introduce a second highlight; pressing another segment creates two neutral 0.0980392-alpha layers, removes intervening dividers, clears the press on exit, and changes the highlight on reentry. Selection changes on valid release, not on down or drag. The measured selection and highlight endpoints are discrete, without exposed layer animation keys. No interpolating sliding pill is invented. Focus loss, disabling and cancellation clear the press state.

A held slider uses a different native LiftPortal material, not merely a larger opaque capsule. The recovered graph contains glassBackground, displacementMap, glassForeground and two vibrantColorMatrix filters. At measured size d=min(width,height), inner refraction amount is -0.5d and height 0.18d; shadow amount 0.25d, radius 8, native offset [0,7], blur radius 2. Foreground aberration amount is height/19, offset height/1.8, angle -pi/12 and edge start -0.2height. Independent Rust and WebGPU renderers crossfade the opaque thumb and its fitted shadow into a continuous optical layer, including the graph-derived foreground aberration. Captured 20-float vibrant matrix words are available via nativeControlMatrix("slider-thumb", scheme, index) or Rust slider_thumb_matrix; their private mask geometry is not reconstructed and must be supplied by the host. The background and foreground filter graph is projected into explicit AIR operands; exact encoder binding, source scale, native shadow limit, clamp selection, track-inclusive backdrop composition, and private compositor execution are not recovered. Supply a resolved source/binding when available.

Across 120 retained lift/release frames, peak geometric deviation is 0.688 logical points and peak opacity deviation is 0.172 (absolute normalized alpha), reflecting nominal interpolation and run-loop scheduling. The recovered graph scalar relationships and matrix words are separately checked against observed filter inputs. These are finite native graph witnesses, not native screen-pixel equivalence. Direct synthetic keyboard calls did not qualify native keyboard dispatch; existing keyboard, reduced motion, RTL and focus policies remain explicit host behavior. All geometry and optical evaluation remain independent of output resolution.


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

The supported kinds are button, segmented, slider and dropdown; button styles are regular, clear and prominent. The reducer returns immutable state and one-shot activate/changed flags. The host owns event dispatch, pointer capture, actual accessibility semantics, text/glyph shapes, native window placement and keyboard focus management. Hit regions and pose are available independent of any rendering backend. Menu item and segment disabled indices are supported. Slider hit tests return an unclamped normalized position and the current logical center travel; pass both through to the reducer so a grab offset survives thumb enlargement and motion beyond an endpoint. Hosts supplying normalized inputs alone use normalized-offset tracking. Zero travel uses the bounded midpoint policy.

The renderer integrates the analytic logical geometry and optical layers at final output subsamples. The WGSL solid evaluator runs rounded-rectangle coverage and layer compositing; f32-near-boundary classifications are conservatively flagged and resolved with the analytic f64 field, preserving segment seams and exact source-over order. optical evaluation and vibrant matrices use the existing GPU AIR evaluators. All captures are input operands, not rendered bitmap textures. Very high magnification uses the existing precision policy and CPU route, or fails explicitly when requested GPU precision is insufficient. The host can supply its exact resolved background binding instead of the default profile. Source maps are explicitly remapped to host logical extent.

Button label matrices are available via nativeControlForegroundQuery (text), and tint/press overlays consume the measured matrix at the analytically resolved control mask. For popup graph matrices use nativeControlMatrix with the native graph role index; host content mask and sampled/destination operands can be supplied to vibrantColorMatrix or createNativeAppearanceEvaluator. Labels and menu icons are not synthesized. The regular-dark disabled text alpha is observed; other disabled button text choices are projected. Button control-size variants beyond the observed normal size, adaptive native optical parameter selection, arbitrary accent behavior and exact private layer mask geometry remain host projections.

## Oracle control refinement

Oracle source commit: `9ba14d6e18442cd2b833a64a2983d9783f38d8aa`. The original popup-filter and selected-row captures, producer contract and two source probes are retained unchanged in the qualification directory. The original live-popup encoder probe produced zero joined records. Eight subsequent owned SwiftUI-host same-input replays of the six Oracle and two local menu graphs yielded 176 joined encoder records, including 72 264-byte bindings. The independent Rust and JS packing implementations reproduce bytes 64 through 263 exactly for all eight central witnesses (1,600 bytes per implementation). These are native same-input filter executions, not direct WindowServer popup bindings. The 48-byte SDF prefix and 16-byte source-dependent displacement are not claimed reconstructed. The renderer explicitly remaps source displacement to the host logical extent; default surface scale is the measured 0.25. Other surface scales and sizes outside finite witnesses are bounded extensions.

The menu family uses the minimum logical dimension d. Blur radius is clamp((d+8)/42, 4/3, 4); shadow and bleed transition factors are clamp((d-48)/112,0,1) and clamp((d-64)/96,0,1). Refraction and shadow lengths are linear or capped functions of d. The recovered shadow base alpha and native matrix construction reproduce exact half rows at the captured inputs. Ten additional live active NSPopUpButton cases (1, 5, 6, 7 and 12 items in each scheme) check 160 size-dependent scalar values, with absolute differences below 1e-8. The one-item cases established the lower blur clamp. The remaining held-out scalar checks establish finite target validation, not universal native parameter selection.

The selected row follows the exact observed graph order: SDR normalization, Gaussian radius 30 with normalized edges, white monochrome backdrop at scale 0.125, scheme-specific captured soft-light tint, then accent fill at 0.75 opacity. The default evaluates the popup and original source at nine logical Gaussian quadrature points per selected sample, not at cached screen pixels. Radius/2 as sigma, three-node Gaussian integration per axis, source-over backdrop, normalized straight color, standard luma and separable soft-light are explicit host approximations. The private CA Gaussian kernel, actual row surface sampling/transfer, adaptive accent and native blend execution remain unqualified. An authored constant fill no longer substitutes for the measured layer stack.

The segmented layout now matches the measured 169.5 x 24 witness: first segment width 56.5, interior/last selected or pressed segment has a one-point leading gap and width 55.5; dividers begin at the corresponding boundary rather than straddling it. Equal-width extension and RTL remain host policy.

Owned cacheDisplay samples provide the dark thumb body RGB 0.9531050324440002 and white light body. The observed light graph exposes two shadow layers; the dark graph uses private RBDrawingLayer drawing. The continuous approximation uses Gaussian capsule integration with a 24-node logical midpoint quadrature and approximate normal CDF in independent Rust and WGSL implementations. Dark sigma 6/1, offset 3/1, opacity 0.04451236540953556/0.06632307068543485; light sigma 4/2, offset 3/1, opacity 0/0.07773755939056767. These coefficients are fitted, not CA kernel constants; the broad light layer has zero fitted contribution in this witness despite its native graph layer. On a reproducible 917-point off-track/exterior subset per scheme, normalized shadow-alpha RMS is below 0.002. The sample records are qualification evidence only, never runtime texture assets. The rest shadow fit fades during the measured lift and is extrapolated continuously during that transition; the exact private shadow kernel, pixel snapping and compositor presentation remain unresolved.

All four controls preserve logical evaluation and the existing six release gates. Independent Rust/JavaScript and WebGPU agreement is not proof of native framebuffer equivalence. Button and segmented endpoints, slider tap and cell-tracking geometry/timing, and popup dismissal use their respective observed behavior without inventing private springs. Native pointer dispatch, continuous spring reconstruction, native window scheduling and opening transition, private row/slider kernel, exact text/glyph and accessibility semantics remain bounded or host-supplied. Use a host-resolved binding to override the optical defaults.

## Rust API

The public native_controls module provides State, Kind, Style, Event, Input, Key, Motion, LayoutOptions, timing, layout, hit_test, optics, button_matrix, button_text_matrix and render_frame. It uses the same retained timing knots and captured byte/matrix operands, independent Rust timing, layout, hit testing and rendering arithmetic. The menu family is evaluated independently in Rust and JavaScript against the same native replay records. Other projected optical defaults are shared constants, not independent native captures. Host-resolved Binding is accepted by render_frame.

## Reproduction and regression gates

Evidence is under evidence/qualification/native-controls. The probes attach only to owned test application processes. Native capture data, aggregate timing fits and limitations are retained outside the runtime packages; only compact runtime evidence operands are shipped. The native-controls tests, Rust/JS parity and Apple M2 and hosted WebGPU parity scripts qualify the portable implementation. These compare independent implementations, not native framebuffer equality or unrestricted control timing.

## Glass-effect segmented controls and switch toggles

The ordinary AppKit segmented control is intentionally distinct from the native
toolbar glass platter. Use `toolbar-segmented` (Rust `Kind::ToolbarSegmented`)
for the native macOS toolbar appearance, or `glass-segmented`
(`Kind::GlassSegmented`) for the observed SwiftUI content Picker with an
explicit interactive regular glassEffect. Both retain selection, pressed
highlight, drag across items, cancellation and commit-on-release semantics.
The toolbar witness is 184.5 x 36 points with 61.5-point nominal segments,
28-point selection pills, 14-point radii, outer 4-point insets, and
1- and 2-point interior insets. The glass platter stays present during
interaction; the native selected and pressed pills update discretely.
No separate sliding glass selection indicator was observed in these macOS
routes. The SwiftUI toolbar route and ordinary content route are not interchangeable.

Use `toggle` for the native switch's glass-lift behavior and `glass-toggle`
for that switch with an explicit interactive glassEffect behind it.
The normal switch has a 54 x 24 point track, a 32 x 20 point resting thumb,
18-point center travel, and a 50 x 31 point held refractive thumb. The
native lift graph has inner refraction amount -15.5 and height 5.58 at
full lift; its foreground aberration is size-dependent. Press/hold, drag
preview, release, cancellation, keyboard and reduced motion are represented
in the control reducer. The observed release includes a small geometry
undershoot, represented by continuous bounded Hermite interpolation.
The actual native toggle value remains unchanged during drag until release.

### Target-qualified switch tracking and motion refinement

The macOS 26.5.1 (25F80) AppKit implementation was inspected through the
connected local shell using dyld_info and direct native method probes.
The 828 retained decisions cover both initial values, both layout directions,
and pointer locations across and outside the track. Switch hit testing now
reports the full-track logical fraction (slider input remains thumb travel).
On the current-value half, crossing the center selects the other binary
presentation target. When the initial press is on the opposite half, a
strict 40% full-width directional displacement is required. RTL midpoint
tie behavior follows the observed native branch. Dragging animates toward
a binary preview, rather than sliding directly with the pointer. Commit
preserves an ongoing preview transition; unchanged releases do not activate.
Cancellation and normalized host input remain portable integration policies.

Native layer captures retain 1,642 observations, including six programmatic
position changes and four isolated highlight transitions per appearance.
The two appearance runs agree on measured phase amplitudes: position
overshoot peaks at approximately 4.16% of the 18-point center travel.
The inspected implicit animation context duration is 0.3 seconds, not the
actual observed settling time. A 10 ms nominal position-phase correction was
calibrated on dark captures and independently checked against light captures.
The continuous nominal timing envelope now
extends through 0.55 seconds; position overshoot is retained in logical
geometry while color opacity is clamped separately. Pure highlight release
uses the measured monotone lift envelope; a simultaneous state-change release
uses the position envelope for the shrinking thumb, with a nominal one-phase
material lead. These phase intervals and interrupted-motion retargeting are
bounded reconstructions, not a recovered private spring integrator. Reduced
motion still selects the endpoint immediately. No runtime frame quantization
or output-density dependency is introduced.

Raw native probes, disassembly, compressed logical layer observations,
phase knots and their SHA-256 manifest are retained in
evidence/qualification/native-controls/motion-native. Rust and JavaScript
replay all tracking decisions and phase knots independently.

All geometry, animation time and optics are evaluated in logical coordinates;
no control raster is scaled or reused. The extra backdrop optical layer
is composed before the existing solids and held thumb. The default optical
operands are graph-derived projections, not joined native encoder bindings.
Caller-provided bindings may replace the WebGPU wrapper and thumb separately.
The captured wrapped-control baseline vibrant matrix words are exposed through
`nativeControlMatrix` and Rust `wrapped_control_matrix`; private masks remain
host-owned. The native switch also has a first displacement-map input amount
7.75 at full lift, retained in the trace but not reconstructed as an exact
private sampling field. Nested glass source sampling uses the host source,
not an exact reproduction of the native composed track backdrop.

Bounds: adaptive face selection, private SDF and vibrancy masks, actual
encoder operands, exact animation spring and event-dispatch scheduling,
interrupted/keyboard/RTL/disabled policies, general control sizes,
wrapped inner neutral layer projection, switch resting shadow approximation,
and nested compositor source selection are not certified native-equivalent.
Do not interpret independent Rust/WebGPU parity as native framebuffer parity.


## Interrupted switch motion

Fresh owned SwiftUI switch probes retained 1,366 observations in dark and
light appearances, including four programmatic reversals and three early
pure-lift releases per appearance. A separate 884-observation slider probe
did not justify replacing the current slider curves. All raw logical layer
records and probe sources are retained in interrupted-motion with a SHA-256
manifest. The 28 phase samples before terminal settlement satisfy a fitted
second-order recurrence to approximately 2e-14 normalized amplitude.
The associated damped frequency is 9.54988865 rad/s and decay 9.66257723/s.
These identify a finite observed response, not the private integrator.

When the switch position is retargeted during movement, the continuous
position and derivative are carried into an analytic damped response, with
a 24 ms nominal previous-target continuation calibrated on dark observations.
The subsequent response settles continuously to the new endpoint. A pure
release during the initial lift overlaps the previous growth with the
release envelope; geometry and material have separately calibrated phase
leads. Arbitrary repeated interruptions remain a bounded projection;
the original rest-to-endpoint curve and reduced-motion endpoints are
unchanged. The replay tests require improvement against all six appearance
and channel groups, and independent Rust/JS parity adds 57 motion cases.
The GPU qualification now includes 16 extra interrupted frames.

Normalized RMS error falls from 0.09039 to 0.02040 (dark reversal position),
0.07392 to 0.02387 (light), 0.11084 to 0.02860 (dark lift geometry),
0.10574 to 0.02972 (light), 0.15395 to 0.09040 (dark lift material), and
0.15999 to 0.08804 (light). These finite traces do not certify arbitrary
native timing, exact pointer dispatch, or native framebuffer equivalence.


## Continuous switch tracking and exact track boundaries

The native Solarium switch's continuous target-action route is now available
as an optional `continuous: true` state-construction option (Rust
`State::continuous`), for toggle and glass-toggle. The default deferred
behavior remains unchanged. While continuous tracking is active, each
changed drag target commits immediately and emits one action; same-value
moves do not emit duplicate actions or restart the animation. The drag
decision retains the initial committed state instead of the changing
current state. An ordinary deferred drag previews without committing until
release. Native release inside without any changed drag target toggles;
outside release uses the drag decision. Host cancellation retains the
last committed value in continuous mode. The cancellation behavior is an
explicit portable policy, not a direct native event-dispatch claim.

AppKit disassembly and 96 owned native sequences retained 288 observations
of committed state, presentation state, highlight, and cumulative action
delivery. An additional 64 exact-edge observations establish the half-open
track rectangle. Both portable switch kinds independently replay all
352 observations in each backend (704 checks per backend). This evidence
is restricted to normal-size Solarium NSSwitch controls, not general
direct-touch input, system haptics, or arbitrary native sizes. The
resolution-independent geometry policy is unchanged.


## Native slider tick arithmetic

The normalized slider step contract now follows AppKit's actual binary64
tick values: `steps` denotes the number of intervals, so the corresponding
native tick-mark count is `steps + 1`. The tick word is the index
multiplied by the reciprocal interval count, rather than index division.
The closest tick is chosen by comparing the two neighboring represented
distances, with an exact tie selecting the lower tick. This differs from
rounding the normalized value times the interval count, especially near
midpoints and non-power-of-two counts. Both backends reproduce 28,350
native closest-tick and programmatic set-value observations across tick
counts 2 through 64 and both layout directions, including the binary64
predecessor and successor of each nominal midpoint. The same snapping
operator is used in slider pointer, keyboard and programmatic updates;
general event dispatch, non-normalized ranges, tick drawing and counts
outside the captured range remain portable policies. Zero intervals
retains the continuous control contract.


## Interrupted slider material release

Eight consecutive measured outer-thumb geometry amplitudes satisfy a
second-order recurrence with maximum normalized residual 2.7e-15
(excluding terminal clamping). The fitted decay is 20.14353026315/s
and damped frequency is 16.42183172485 rad/s. These are phase-law
parameters, not a recovered private integrator identity. Applying them to
an interrupted optical lift uses the existing lift derivative with a
1.25 velocity multiplier, 4 ms nominal old-target continuation, and
1.1 release time multiplier, calibrated on the initial dark interruption
capture. The release retains its initial optical weight exactly, clamps to
the unit interval, and settles continuously by 0.4 s. Early re-press
starts from the current crossfade. Rest-to-rest release, reduced motion,
and the existing geometry envelope remain unchanged; alternative geometry
retarget fits did not generalize to independent captures.

The source-bound evidence retains 2,620 observations across four native
capture groups, with 2,090 release samples replayed independently in both
backends. Normalized optical-weight RMS errors change from 0.07289 to
0.02720 (initial dark), 0.05698 to 0.04681 (initial light), 0.05380 to
0.04445 (repeated dark) and 0.07209 to 0.03964 (repeated light).
The repeated dataset uses 15 sequences per appearance and records actual
release age rather than a last-observation proxy. These measurements do not
establish exact native framebuffer equivalence, global pointer scheduling,
or general arbitrary interruption equivalence. The GPU suite includes
12 additional early-release frames; Rust/JavaScript parity adds 45 timing cases.


## Native slider keyboard commands and hover evidence

The native default horizontal slider arrow increment is 5% of its normalized
range, not 1%. A tick-constrained slider advances one tick interval and
uses the native tick snapping rule. Left/right follow the layout direction;
up/down increase/decrease independently. Each arrow command sends one
action even when already clamped at the endpoint. The portable reducer
returns activate for that action and changed only for a changed value.
All 400 direct native command observations match both backends exactly.
In two SwiftUI-hosted slider captures, 440 sampled arrow-command states
show immediate bound-value updates and only the old or new thumb position,
not intermediate tap-animation positions. Keyboard arrow presentation is
therefore immediate in the portable logical model; the first native
displayed frame may be scheduled later. Home/end behavior remains the
previous explicit portable policy; custom increment and modifier-key
behavior are not qualified.

A separate synthetic hover investigation retained 148 active graph
observations of regular glass buttons, sliders, glass switches and glass
segmented controls. The tested views exposed no tracking areas, and
synthetic enter/exit and window mouseMoved paths did not change the graph.
This is a negative probe result, not evidence that actual WindowServer
pointer hover never changes native Glass. No unsupported hover curve
has been added.


## Configured slider keyboard increments

The portable slider accepts an optional normalized `increment` (Rust
`State::increment`) with default zero. Native direct arrow commands
use a configured positive increment up to and including one, otherwise
the existing 5% default; tick-constrained sliders use one interval
regardless of this setting. The portable option retains the finite
requested value rather than reproducing native property-storage quirks.
Native AppKit stored a negative increment but ignored it, and reset
above-one values to zero. The resulting arrow value and action match
all 3,600 native observations spanning nine requested increments,
including adjacent binary64 values around one, ten tick counts and
both layout directions. Nonfinite portable options are rejected.
Physical modifier-key dispatch and Home/End remain unqualified.


## Focused SwiftUI slider keyboard routing

A subsequent owned-window probe successfully made the hosted
CustomMarkedSlider first responder and delivered synthetic keyDown through
the active window, rather than relying on unfocused direct keyDown.
Across dark and light appearances, 72 continuous-slider command
observations (default/custom increment, ordinary/Option/Shift) match the
same arrow behavior. Home and End leave the bound value unchanged,
including 12 further observations after attempted dynamic tick
configuration. The slider reducer now leaves Home/End unchanged rather
than animating to an endpoint; hosts requiring that accessibility
convention can explicitly set the value. The 24 arrow observations
after dynamic tick reconfiguration were not qualified: SwiftUI did
not retain the intended tick constraint, and the first arrow produced
an inconsistent result. The independent native tick-command evidence
remains the source for tick-constrained behavior. This narrows the
previous Home/End and modifier limitations without claiming global
keyboard routing or physical event equivalence.

### Five mounted SwiftUI control sizes (25F80)

Button heights 13, 20, 24, 28, 36 pt correspond to native radii 4, 5, 6,
14, 18 pt. Measured geometry-specific refraction, shadow and bleed lengths
are projected onto the retained normal-size ABI, not claimed captured ABI at
other sizes. Disabled prominent buttons use the Regular optical profile and
no prominent tint. Measured disabled label matrices are retained.

Glass segmented heights 16, 20, 24, 28, 36 pt use inner radii 4, 5, 6,
14, 18 pt and outer capsule radii h/2. Nonfirst selection has a fixed 1 pt
leading inset on the measured widths. Selection opacity is 0.25 when disabled.
Base and selected/pressed neutral layers now use their measured native
vibrancy matrices in the independent CPU and WGSL renderers. Composed
logical destination as the sampled backdrop is an explicit portable source
selection, not native nested compositor proof. Arbitrary sizes, accent
selection and system event timing remain bounded. All geometry and masks are
continuous in logical coordinates.

## Pass 29 | Explicit AppKit declaration and resting geometry

See [Pass 29 handoff](PASS29_HANDOFF.md) for the declaration-to-render-state matrix, native probe receipts and exact residuals. In ordinary idle segmented/dropdown state, programmatic assignment accepts a valid disabled item index without an action. User actions still respect parent and item enablement. An explicit ordinary segmented choose event represents an authorized host action, not system accessibility delivery.

The opt-in JS layout option appKitGeometry accepts {kind:"segmented",widths:[...]} for explicit fitted AppKit widths or {kind:"slider-rest",displayScale:2} for the measured resting horizontal cell domain. Rust exposes layout_with_appkit_geometry and AppKitControlGeometry via native_controls and the control component alias. These modes preserve the observed logical item/cell rectangles, not native glyph, selection-mask, pointer seam, animation or source/encoder identity. Default continuous geometry is unchanged. Unqualified sizes, scale and motion are rejected instead of silently promoted.

### Pass 29 strengthening

See [Pass 29 strengthening](PASS29_STRENGTHENING.md) for active/key/main window experiments, exact intrinsic text advance formulas and segmented item geometry, explicit focused-key routing, native menu placement and a separate nonselecting command lifecycle. The active Regular light background material spring is joined to 35 exact black descriptor coefficients; the white and fill residuals and all prior fitted control timing curves remain. Independent projected sequences exercise every supported control family; native framebuffer and unrestricted binding/dispatch remain open.
