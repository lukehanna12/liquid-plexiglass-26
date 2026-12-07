# Pass 26–27 strengthening | owned active dispatch and interactive composition

Target: macOS 26.5.1 (25F80), Apple M2/G14G. Parent:
`d37806dd3f0f3dbc51b031e6e60e8563fe755358`.
This is a bounded strengthening, not completion of all original assignments.
Pass 28 has not begun.

## Owned-window setup and evidence boundary

Normal application bundle launch using LaunchServices and the public
`NSApplication` run loop, followed by ordinary activation/key-window and
first-responder requests, succeeded where the unbundled launch did not.
The admitted active captures record actual active/frontmost/key/main/visible
state, positive AppKit occlusion visibility, 2x backing scale, actual first
responder, appearance and anonymous intersection geometry before delivery.
Public window-list geometry nevertheless shows an external layer-20 window
whose bounds intersect the entire owned diagnostic window. Positive visibility
does not establish unobstructed optical input. The intersection is not proof
that the external surface is opaque; it is sufficient to withhold the
unobstructed claim. No attempt was made to dismiss, hide or alter another
application or system window.

Seven of eight final-source direct event runs passed setup (one rejected).
Fourteen of sixteen final-source button runs passed (the two unfocused active
button trials were rejected). Earlier successful active/unfocused observations
are retained as exploratory, not included in the source-bound qualification.
The voluntary normal event-loop generic interactive glass/button diagnostic
completed with zero delivered input events. There is no physical pointer,
pressure, keyboard, AX, gesture or native private focus-coordinate evidence
from that trial. Normal public owned-window activation is not an authorization
impediment; the outstanding issue is obtaining genuinely unobstructed,
participating, discriminating experimental conditions.

## Pass 26: direct native routing and continuous transformed ownership

98 actual constructed NSEvent identities entered public NSWindow.sendEvent;
97 responder callbacks and one nil callback were independently predicted.
All callback identities, event kinds, flags, ordering, and local points matched.
The admitted serial domain includes first-responder mouse-move routing,
geometric down ownership, retained capture across drag out/re-entry and up,
separate left/right tracking, and prior-target retention for the supplied
second-click count in the observed double-click sequence. This is positive
native dispatch below the OS input-source boundary, not physical input or
private gesture arbitration. No arbitrary click-count/cancellation,
concurrency, automatic focus selection or scheduler claim. The callback
CATransaction observations are preserved, not promoted into a private
animation-selection rule.

3,960 actual direct hitTest queries across repeated active and inactive
controls matched ownership exactly; 7,920 coordinate components have maximum
absolute error 2.842170943040401e-14 (new transformed-domain bound 2e-12;
prior axis-aligned exact tests unchanged). Discovery and independent held-out
frame/bounds rotations and fractional positions distinguish the frame footprint
from delivered local coordinates. Bounds rotation changes the local map but
does not rotate the hit rectangle; frame rotation rotates the tested footprint.
The rounded NSGlassEffectView still forwards its rectangular full-content
region on these public AppKit fixtures, including optical corner regions.
Private arbitrary contour and SwiftUI hit shapes remain unresolved.

New public, explicit APIs:
- JS `nativeOwnedAffineHitTest` / Rust `owned_affine_hit_test`:
  separate frame-to-window and local-to-window affine maps, positive rectangle,
  explicit orientation, ordered children and full-content wrapper constraint.
  No rasterization. General affine input is an explicit mathematical extension
  beyond the sampled rotations, not a native arbitrary-affine producer claim.
- JS `nativeOwnedDirectEvent` / Rust `OwnedDirectEventState::advance`:
  serial resolved hit and first-responder identities, capture and observed
  supplied double-click retention. Invalid transitions are rejected.
- JS `nativeActiveButtonOperands` / Rust `ResolvedButtonAppearance::active`:
  enabled active/key Regular/Clear resolved bias and text alpha, compatible with
  ordinary control layout/foreground and existing frame composition. No
  default change; the prior ordinary control layout already used these
  high-alpha scheme endpoints.

## Pass 27: active buttons and independent projected rendering

644 button state snapshots replay independently from 140 direct event
identities and matched no-event controls. Twenty action joins are exactly
predicted, including outside release cancellation and repeated inside
release. In eight admitted active processes, all 368 text matrices and 90
pressed overlay matrices match their observed Float32 model/presentation
words. The conditional pressed-alpha arithmetic also matches active idle
text alpha. Active bias is limited to the observed +1 dark and -1 light
endpoints, despite three intended backdrop changes. Intermediate active bias
is an explicit resolved extension of the earlier pressed law, not a
qualified automatic producer. The new API does not infer disabled or
activation-transition behavior. Extra SDF matrix and all raw active/inactive
descriptor states are retained for Pass 28; they are not asserted to be
focus effects.

64 complete projected frames (3,328 channels including explicit host glyph
coverage) independently advance the event state in Rust and JS, then exercise
the existing continuous control optical renderer and appearance evaluator.
Two projected geometries, two output densities, six source changes and 21
distinct outputs; 49 text composites differ from an explicit inactive idle
endpoint counterfactual. Physical Apple M2 WebGPU (nonfallback metal-3 adapter)
max error versus Rust: 5.656239454587819e-8; JS/Rust max:
4.79006860842901e-8. The dark observed face is patched into the retained
template; active light/clear extended-white face values exceed the existing
native face constructor's bounded domain and are retained but not forced
through it. Their projections use prior qualified templates. The input source,
sampling viewport and glyph coverage are explicit host controls, not native
captured pixels. No same-native-draw binding, automatic event-to-optical
producer, physical scheduler or full native frame closure follows.

## Retained residuals, negative controls and ledger

The earlier 34/154 varying idle-alpha residuals remain retained. A translated
endpoint candidate using the already known pressed law reduces discovery
residuals to 3/154, but fails 6/154 new held-out inactive samples where the old
interpolation has zero residuals. It is rejected, not installed.

The earlier continuous mixed spring, exact two-style white law and 118
descriptor joins are independently replayed. Compare six predetermined
arithmetic order/precision variants to the reviewed formula on the original
58 discovery and 60 held-out joins. None resolves all black/white/fill
residuals; the original 14 black, three single-style white and 31 alpha
mismatches remain explicit. No coefficient fit, tolerance relaxation or
automatic producer admission. The earlier 48 mixed white matches and all
original Pass 24 residuals remain unchanged.

The ledger advances event-dispatch from open to bounded-native **only for
serial direct native owned-window routing**. Event-hit-test and event-press
broaden within bounded-native; event-hover and event-optics remain open.
No baseline uncertainty is eliminated (native-proof), no operation added or
removed. The immutable 116-operation baseline and current 153-operation
denominator are unchanged.

Pass 28 retains its comprehensive window activation/appearance/material
assignment. Further 26–27 work requires positive physical, unobstructed
owned-window trajectories; nonzero private focus-coordinate and mixed vector
join; event-caused animation selection and actual same-draw binding/output.
Use the retained manual, direct-event and button probes as reusable
experimental infrastructure. Do not treat the absence of participating
physical events or the external window intersection as authorization denial.

## Reproduce

From the exact target, compile the three retained Swift sources into their
corresponding normal app bundles using their retained Info.plist files, and
launch with the probe arguments documented in `evidence/qualification/native-owned-active-v2/README.md`.
Run `python3 native/interaction-v2/verify.py`,
`python3 native/interaction-v2/residuals.py`,
`node --test tests/native-owned-active-v2.test.mjs`,
`cargo test --locked --test native_owned_active_v2`,
`node scripts/native-owned-active-v2-parity.mjs` and
`LP_NATIVE=1 node scripts/native-owned-active-v2-parity.mjs --gpu`.
The retained receipt validates exact reviewed source bytes separately.
