# Control constituent coverage and native lineage — pass 1

Target: macOS 26.5.1 (25F80), Apple M2/G14G, mounted 2x AppKit controls. Parent: 5f57f5112849fe9e0c5ca3ecaca9e685d1af9c7a. This is a cumulative frontier, not a declaration of native equivalence. The Regular glass button remains the reference depth, including offscreen provider selection, writer and consumer joins, sampled geometry, allocation, and storage arithmetic. All existing bounded qualification and adverse evidence remain in force.

## New native evidence

- 108 completed hidden SwiftUI slider cases, varying all four intrinsic sizes, scheme, enabled state, logical value, with additional widths/tint/RTL cases. 324 final-frame hash comparisons (three frames each), traced versus uninstrumented, match. Retain completed cases only; an interrupted later batch is not counted. Target bytes were hashed by the capture harness; full target bytes are retained for the intervention subset, not every sweep case.
- Twelve paired controlled interventions (both schemes, unmodified, change each of three backgrounds, and remove each of two fill layers). 36 paired frame hashes match. The last dark removal was captured as its own paired process after a multi-case trace did not finish; different multi-case and isolated process hashes were observed, so those contexts are not equated.
- At value .37, the slider writes the two 69 x 6 fill resources and the 180 x 6 track resource into RGBA16Float ImageOffscreen allocations. The alpha modal words in the writer's scissor are 0x2a06, 0x2e46 and 0x2e46 respectively. Assigning .25 to exactly one layer changes only its associated resource modal alpha to 0x3400; setting a fill layer opacity to zero removes the corresponding allocation. The traced consumer binds the same three IDs in reverse order at fragment texture slot 3. The first and subsequent frames use different shader labels even where final hashes match. Replay verifies 64 writer/consumer joins across the two populated frames. This verifies the identified native resource roles, not all edge texels, filter arithmetic, allocator padding or lossless storage.
- 53 complete native graph sweeps, 948 samples: 568 slider, 380 ordinary/wrapped toggle, segmented and dropdown trigger samples. Hidden, key active and visible inactive are separate observed conditions. The light resting slider and toggle share two CALayer shadow descriptors (opacity 1, color alpha about .1, radii 12 and 2, offsets [0,3] and [0,1]); dark uses a private RBDrawingLayer. No claim is made that these descriptors directly specify the portable Gaussian kernel.
- Ordinary enabled active slider/selected track and segmented/toggle selection have four accent-related layers. The active disabled slider has one neutral layer with opacity .25; active disabled selected toggle/segments use .25 for all four. Inactive sliders/toggles use neutral .0980392173 and .04705882445; inactive segments use .0980392173 and .03; disabled neutral selection layers are .5. Inactive toggle off uses only the first neutral layer. Dropdown trigger's .04705882445 and .03 layers keep their previously observed disabled .5 opacity. Native dark color components slightly exceed one; portable unit-range RGB remains bounded.
- Wrapped constituent matrices were captured from actual CAColorMatrix words, not inferred from output. 256 matrices exactly match independent Float32 evaluations of retained constructors and the observed alpha overrides. Wrapped neutral toggle primary/off/active-on overlay .08; secondary inactive .04 light or .08 dark. Wrapped segment base, second base, active neutral overlay, two inactive selection constituents and divider select the observed matrices. Text, private wrapper highlight/foreground masks and dynamic pressed layers remain separate.
- Ordinary and wrapped accent colors differ even with the same SwiftUI tint; the correct resolved accent for the active control remains a host operand. No universal conversion is asserted.

- Twenty additional visible wrapped-toggle observations across five grayscale backdrops, both schemes and active/non-key states retain the full CAFilter scalars and fill color. Inactive blur radius is 2 (active 4/3), outer refraction/shadow/holding tone are off, and the foreground CASDFLayer opacity is zero. Face descriptors vary even within a fixed activity state; the upstream adaptive producer is not established.

## Integrated bounded runtime changes

The ordinary layout now supports explicit host-resolved window activity: JS/TS `windowActive` on layout and intrinsic layout; Rust `layout_with_window_activity` including optional AppKit geometry. Omission retains active layout for backwards compatibility. The existing standard rendering path selects the recovered neutral and accent layer families, including disabled opacity and wrapped toggle/segment matrix execution; no separate rendering entrypoint is required. This is a host-resolved activity operand, not discovery of native window-manager state. Pressed/lift/moving transitions retain the prior portable envelopes; neutral crossfade is a bounded projection. Private active material selection, native sampled masks, shader binding and compression still require additional work.

Default glass-toggle and glass-segmented wrapper rendering now routes inactive layouts through the existing inactive-window optical evaluator in Rust and JS, retaining inner geometry and source mapping, selecting blur radius 2, and disabling outer refraction, shadow, bleed and holding tone. The pre-existing compact inactive face is a bounded proxy, not the measured adaptive face producer. JS explicit binding overrides are retained. Toolbar wrapper activity is not extrapolated from this evidence.

Resting standard slider fill reaches zero and full track width. The bounded continuous edge-ramp candidate uses `clamp(50.75*v)` and its reflected endpoint, plus the center-travel term. 560/568 actual half-point mounted widths agree after measuring the candidate at 2x. Eight residuals are exactly .5 pt, so 50.75 is an empirical coefficient, not a recovered private constant. No rounding is performed in the continuous default; explicit bounded AppKit route uses its existing 2x rounding convention. Interior and lifted geometry retain their previous models. Near-ends in nonstandard geometry are not extrapolated by this change.

## Cumulative constituent frontier

| Control | Constituent | Established / integrated | Remaining before Regular-button depth |
|---|---|---|---|
| Regular, Clear, Prominent button | Body, radius, static material, overlay, text and tint | Prior binding, matrices, scalar/mesh/storage studies; independent renderer | Active material producer selection; dynamic hover/press/disabled transforms; exact foreground mask and full native composite |
| Slider | Neutral track | Four size families, writer/resource and consumer identity, alpha and disabled topology; ordinary renderer | Native continuous coverage and exact edge/compression words |
| Slider | Filled track | Two inactive resources causally separated; four active layers and disabled topology; endpoint projection integrated | Exact endpoint coefficient and clipping, active physical writer/consumer, changing fill during lift/drag |
| Slider | Rest thumb, shadow | Resting geometry; public light shadow descriptors shared with toggle; prior bounded shadow render | Derive actual filter/kernel, dark RBDrawingLayer source and raster |
| Slider | Lifted thumb and interaction | Prior explicit optics, pose envelopes, interruption, drag/keyboard; sampled endpoint evidence | Actual lift producer, offscreen vs active routing, motion law, sample/compression and automatic bindings |
| Toggle / glass-toggle | Track, selection, resting thumb | Four intrinsic sizes; ordinary active/inactive state opacity and wrapped neutral matrices integrated | Inactive optical switches integrated; adaptive face/active provider; exact dark thumb, shadows, native movement and spring |
| Toggle / glass-toggle | Lift, press, motion | Prior bounded geometry and interrupted motion; shared slider optics | Qualify all constituent moving geometry, material and native state routing |
| Segmented / glass-segmented | Base, selection, divider, labels | Prior measured geometry and explicit matrices; new inactive wrapper switches and divider matrix routing | Selection timing, active and pressed resources, native text/glyph mask and full composition |
| Toolbar-segmented | Base/selection/dividers, wrapper | Prior bounded layout and optical replay | Separate active provider/pressed layers, all intrinsic variants and exact masks |
| Dropdown | Trigger, label, arrows | Prior measured geometry; neutral two-layer state across four sizes and modes confirmed | Label, icon/arrow, active/pressed resources and transition selection |
| Dropdown / command menu | Popup, row highlight, divider, glyphs, scroll | Prior menu scalar families, exact central binding joins and bounded timing/layout | Full constituent producers, native selection/highlight/row masks, focus, placement, motion and scrolling across variants |

## Verification

Replays: `native/control-constituents-v1/verify.py`; `tests/control-constituents-v1.test.mjs`; Rust/JS parity via `native/control-constituents-v1/parity.mjs` (208 cases, 4,992 channel comparisons, maximum 9.05e-8); physical Metal-3 WebGPU via `LP_NATIVE=1 node native/control-constituents-v1/gpu.mjs` (40 frames, 1,920 channels, maximum 8.95e-8). These are independent portable implementation comparisons, not native framebuffer equality. The original historical receipts remain bound to the exact previous source; the separate constituent successor record is additive.

## Cumulative successor frontier (motion v2, feedback v3, segment v4, menu v5)

This update records the subsequent bounded results without replacing the original evidence above. The complete historical receipt remains pinned. None of these successor claims establishes unrestricted native framebuffer identity.

| Constituent | Additional qualified coverage | Next causal dependency |
|---|---|---|
| Slider moving thumb and fill | 600 exact drag values, resting-width visual travel, 25% held-size endpoint, five held fill layers, 300 joined checkpoints | Actual intermediate phase/clock producer, edge ramp and snapping, physical active resource joins |
| Toggle and glass-toggle | 16 rest/held endpoint pairs at all four intrinsic sizes; pressed track constituent and wrapped matrix | Insertion/removal timing, material clock, independent dark thumb and shadow kernel |
| Ordinary glass wrapper | 156 delegate notifications, 32 actual observer targets, 96 latest-descriptor joins; 72 additional size-holdout cases, exact face/shadow/scalar evaluations | Sampled source to native notification, dynamic feedback and hysteresis, native resource/encoder binding, highlight mask |
| Segmented and glass-segmented | 2,020 programmatic samples; 33,930 model/presentation comparisons; persistent selection group, explicit widths and resolved RTL; four intrinsic divider families | Physical input/press transition producer, half-point overlap and auto-width producer, labels and masks |
| Dropdown / command menu | 48 settled native cases, 144 placements and 768 rows; standard and separator heights, selected highlight geometry, hidden pull-down title, explicit widths; 276 text/shortcut fields | Section-dependent column producer, native glyph and separator masks/color, scroll arrows, constrained placement, active feedback and dismissal clock |
| Regular, Clear, Prominent button | Earlier source-bound optical/reconstruction and foreground records retained | Automatic active material/press selection, full compositing and resource/storage producer |
| Toolbar-segmented | Earlier separate toolbar optical and layout route retained | Independent provider, all variants and pressed/foreground masks |

Reports: [Motion v2](CONTROL_MOTION_V2.md), [Feedback v3](CONTROL_FEEDBACK_V3.md), [Segment v4](CONTROL_SEGMENT_MOTION_V4.md), [Menu v5](CONTROL_MENU_V5.md). The new wrapper renderer is explicitly host-notification driven; menu separator color and menu width remain explicit host inputs. Portable render comparisons do not qualify the missing native producers.

## Cumulative successor: endpoint blend v2, provider schedule v2 mutation v3 and active v4

| Constituent | New qualified evidence / default integration | Next dependency |
|---|---|---|
| Regular, Clear, Prominent body; glass-toggle and glass-segmented outer wrapper | Shared hidden fixed-graph program selector: first actual glass draw anchors the caller clock, approximately .334 s eligibility, then 2 or 3 actual draws before promotion. 130 traces, 40 prospective holdouts, 763 auxiliary joins, 1,752 paired frame hashes. | Active/display routing, mutation and invalidation reset, cache lifetime, upstream sampled resource words. Do not yet apply this hidden selector to active default optical rendering. |
| Shared glass wrapper mutation and resource lifecycle | 80 traces / 80 baselines, 40 prospective holdouts, 1,417 auxiliary joins. Size and translation can reset eligibility; mutation draw can write/consume MASK before SDF fallback. Glass-segment translation is a distinct rewrite-without-reset route. | Exact invalidation/cache key and active/display transfer; two dynamic toggle selection pairs retain six nonidentical frames. |
| Active-window glass provider (owned offscreen target) | 20 traced pairs; frozen clock stays SDF, long-settled dense clock promotes on frame 6 for all five routes. Prominent short-settled fallback and independently varying filter words expose unresolved feedback. 241/400 paired hashes, 136 joins. | Time-stamped feedback/producer operands, display compositor routing; do not generalize hidden selection. |
| Slider resting and moving fill | Continuous endpoint blend integrated into JS/Rust defaults. 568/568 historical and 1,071/1,072 held-out resting widths, 200/200 active drag and 1,008/1,008 press/release checkpoints; one resting half-point tie retained. | Native rounding/tie, narrow lifted geometry, actual motion clock, edge coverage and storage. |
| Ordinary slider, toggle, segment, dropdown | No hidden glass fragment in the tested static route, independent paired frame hashes. | Individual constituent native producer (not evidence against active or transient glass). |
| Toolbar-segmented and dropdown popup | No new constituent qualification in the above static-route clock study. | Separate toolbar/popup provider and pressed/foreground masks, as before. |

Reports: [Endpoint blend v2](CONTROL_SLIDER_ENDPOINT_BLEND_V2.md), [Provider schedule v2](CONTROL_PROVIDER_SCHEDULE_V2.md), [Provider mutation v3](CONTROL_PROVIDER_MUTATION_V3.md), [Active provider v4](CONTROL_PROVIDER_ACTIVE_V4.md). Historical receipts remain unchanged.

## Cumulative successor: active feedback binding v5

| Constituent | Additional qualification / integration | Remaining |
|---|---|---|
| Regular, Clear, Prominent body; glass-toggle and glass-segmented wrapper | 1,182 actual argument bindings, 7,092 exact appearance groups, 3,546 graph checkpoint joins, 37,824 scalar fields and 1,182 source-writer/blur joins. Extended-white face and linear-premultiplied fill transport, combined SDR shadow alpha in ordinary wrapper defaults; resolved button retains captured geometry/optics. | Notification producer, automatic selection, live resource/storage, foreground and full composite. |
| Shared active feedback | 160 fresh stages / 69 observer deliveries; 88 persistent color stages with callbacks and 32 cross-control matches. Eight persistent floating-point reduction residuals retained. Two neutral half-bin sweeps agree across 26 colors but refute direct quantization at six. | Exact sampled reduction and state delivery; do not infer settled selector. |
| Slider filled track | 1,112 exact binary ties round upward; near-tie 495/504 retained. | Binary operand and phase arithmetic of the nine residuals; physical lift/drag resource words. |

Report: [Active feedback binding v5](CONTROL_ACTIVE_FEEDBACK_BINDING_V5.md).

### Solid paint / menu viewport v6
- Slider: 458/458 modal RGBA16F writer snapshots (1,832 words), 634 writer/consumer joins, 375/375 paired native frame hashes across 77 traced cases. Ordinary static track/fill now consumes the recovered premultiply/opacity transport; default accent is decoded to linear. Native edges, pressed overlay, shadow and final composition remain open.
- Popup: 680 native view checkpoints, including 274 clipped viewports and 286 arrow glyph boxes. Host-resolved viewport, hit testing, row/highlight clipping and mounted row visibility implemented. Automatic screen placement, glyph mask and scroll clock remain open.
- Toolbar: 28 settled graphs, 4 completed/8 attempted runs. Normal disabled pill/divider graph opacity corrected. Separate 24-frame physical-target sentinel remained untouched; no toolbar shader qualification.
See [Control solid paint and menu viewport v6](CONTROL_SOLID_MENU_V6.md).
