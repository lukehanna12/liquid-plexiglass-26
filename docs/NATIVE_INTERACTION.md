# Native button appearance controls

The native probe uses an owned SwiftUI window and direct NSWindow event delivery, without global pointer manipulation, screenshots, or system process attachment. The tested Regular, Clear, and Prominent button styles in dark and light appearance all produce the same scheme-specific matrix endpoints at the 120ms settled observation. Native button down inserts one white vibrantColorMatrix layer (opacity 1), with signed RGB offsets +/-1 and alpha coefficient 0.08. The text layer's matrix changes from alpha coefficient 0.28 to 0.95 in dark appearance and from 0.30 to 1 in light appearance. Exact matrix bytes are retained in evidence/button-appearance.json. The original observations had unchanged scalar inputs on the glass backdrop. Subsequent exact-target processes demonstrated delayed changes in inputFaceColorMatrixBlack and inputFaceColorMatrixWhite, including persistence after release. The adaptive face producer remains unresolved; the strict scalar assertion is retained.

The Regular dark inside/outside drag case removes the overlay on exit while tracking, restores it on reentry, and removes it on release outside without activating the button. The inside release activates the button once. The explicit portable state machine consumes host hit tests and reproduces these observed endpoints. The cancel event is a host safety policy, not a native measurement.

The API exposes matrices and the state rather than treating vibrantColorMatrix as an ordinary RGBA overlay. Its actual backdrop-aware compositor semantics, continuous timing law, true WindowServer pointer hover, gesture dynamics, focus, accessibility, and general interactive Glass are not identified. Synthetic mouseMoved did not demonstrate an actual hover transition; no native hover curve is claimed. The existing authored optical spring is retained separately.

Run `python3 native/verify_interaction.py` to reproduce six inside and one outside process. The portable tests compare exact 80-byte matrix controls.


The time-series probe records four cumulative observation times per stage
with and without synthetic events. The initial exploratory Regular dark
series observed the face endpoints change from approximately (0.1, 0.5)
to (0.49375, 0.9), persisting through release. The no-event series started
at the latter endpoint and remained unchanged. Eight later serial
processes (four event and four no-event controls across Regular dark,
Clear dark and Regular light) retained their own baseline scalars and
matched the pinned text, overlay and click witnesses for 128 observations.
The two observations are not contradictory: invariance is not universal
and no cause or timing law is established. See the retained initial
and repeated interaction-series receipts in evidence/qualification.
The diagnostic does not waive a failed strict native button check.

The sequential owned-host appearance experiment retained in
evidence/qualification/face-selection measured 64 scalar observations
while replacing the root view's solid backdrop. All 16 settled stages
retained the initial state in each process, with initial transients
retained in the receipt. This does not establish a hysteresis rule:
background changes and the adaptive feedback delivery were not
independently verified. Fresh-host measurements remain evidence of
adaptive behavior; the retained-host result is a negative control, not
a universal static law.

Fresh model/presentation-layer probes on the exact target reproduce
the discrete text and press-overlay endpoints in all 208 observations
across four paired event/no-event Regular button processes. Both
matrix layers report no animation keys at the sampled times. First
post-delivery inspections already show the new endpoint; this is not
a proof of instantaneous native transition or a display timing law.
The unmodified strict verifier also passes all seven cases and 36
observations on this retest. Prior intermittent face scalar changes
remain valid negative evidence; they are not waived. See
evidence/qualification/button-presentation for the full receipt.

Additional static Regular capsule material probes are retained in
evidence/qualification/adaptive-offgrid and adaptive-geometry.
The 79 off-grid controls reject simple nearest-1/32 rounding and
also reject unrestricted double rounding through 1/64. The 25
geometry controls constrain the activation boundary at realized
short dimensions 64 and 64.5 points. The ordinary static renderer now selects the observed lattice state for
all 79 retained off-grid controls on the exact 320 x 64 geometry. See
AUTOMATIC_MATERIAL.md. These observations still establish no unrestricted
adaptive producer or dynamic timing law.

## Backdrop scalar uncertainty

The portable `nativeButtonAppearance` descriptor reports `backdropScalarsUnchanged: null` (Rust `backdrop_scalars_unchanged: None`). The exact text/press matrices remain unchanged. Both invariant and changing backdrop observations are retained, so neither a universal static nor a universal changing law is asserted. Hosts may apply the measured layer endpoints, but must not treat the descriptor as a proof of private adaptive behavior.

The explicit vibrant and backdrop-aware matrix operators now execute the recovered fixed_frag_lph_cph algebra for the supplied measured button matrices. The existing host spring remains labelled portable. Native graph order, runtime program and uniform packing are not inferred. See NATIVE_APPEARANCE.md.
## Adaptive button backdrop handoff | exact-target correction

The invariant-scalar assertion in the original strict probe is not an
invariant of the native system. It is kept unchanged as a historical
diagnostic (including its passing and failing receipts), not silently
retried until it passes. The target qualification now runs
`native/verify_adaptive_button.py` with the independently retained
`AdaptiveButtonProbe.swift`. All seven original event sequences are
tested with seven same-cadence no-event controls. Text matrix words,
press-overlay matrix words, click count, layer topology, scalar keys,
and every non-face-black/white scalar word remain exact requirements.
The current face fill color is captured too. Only the empirically
variable face endpoints and fill may vary within the validated domains;
all variations are recorded, including in controls. This is stronger
coverage of the actual native contract, not a universal claim that
events cause the feedback.

The new 25F80/M2 receipt retains 14 processes, 72 observations and
seven processes with adaptive changes (including controls). Separate
owned-process LLDB traces capture the QuartzCore luminance notification
and DesignLibrary descriptor words; no other processes were attached.
A Regular light button received notification 0.5625 and moved from
black 0.8, white 0.97, white fill alpha 0.25 to black 0.3625, white
0.9625, white fill alpha 0.46875 (native Float32 words). The latter
endpoint agrees exactly with the existing bounded Regular capsule
notification-to-face constructor. Intermediate descriptor values and
the notification are retained, not converted into a fitted timing law.
Debugger perturbation makes those times unsuitable as native timing
evidence. Neither the upstream WindowServer reduction nor the general
private animation/feedback producer is established.

The JS `components/controls` interface's existing
`nativeControlOptics(..., {face, ...})` option now preserves the captured
button template when the host supplies a unit-domain resolved face and
does not request a different Surface scale. Only the twelve packed
half words at the face matrix slot change, via the existing native face
constructor. Other captured operands and existing geometry projection
are unchanged. `captured:false` identifies the edited template. The
existing noncaptured and extended-white fallback routes are retained.
Rust exposes the matching
`components::controls::button_resolved_face_optics` using
`native_filter::Matrix`; the returned binding clears its original
packed bytes to avoid claiming an unmodified capture. It can be passed
to the existing control frame renderer. The face fill input is
premultiplied RGBA, not raw CGColor components. Supply updated resolved
values from the host on each frame; do not infer them solely from the
pressed flag. Defaults remain the existing explicitly bounded capture
route. This closes the loss of captured optical operands when using
current resolved face state, not automatic private scalar generation.

Portable regressions cover all twelve captured button styles,
appearances and press states, two dimensions, and the retained
notification-to-descriptor join. Six full adaptive-face frames on Apple
Metal 3 agree with CPU to 1.1920928955078125e-7 across 2,304 channels;
each differs from the fixed-face baseline. These are cross-backend
render tests on a captured template, not native final-display pixel
equivalence. All raw observation words and probe identities are in
`evidence/qualification/adaptive-button-backdrop`.

### Pass 21: resolved nested wrapper and observed transaction scheduling
The opt-in shared-context wrapper stack and explicit value-history/marked write-drain reducers are qualified in [Pass 21](PASS21_HANDOFF.md). Repeated wrappers read one incoming repeat snapshot, then write on unwind; nested independent clocks are rejected by the retained controls. Native elapsed and requested render time are not interchangeable. The observed default-root replay and registration-sensitive unmarked controls do not identify arbitrary private transaction scheduling. Existing public solver and optical defaults are unchanged.

## Owned direct hit and programmatic action boundary (Pass 26)

See [PASS26_HANDOFF.md](PASS26_HANDOFF.md) for the native receipts, exact domains and retained negative controls. The additive nativeOwnedViewHitTest / owned_view_hit_test takes explicit logical axis-aligned view geometry and ordering, not rendered pixels. nativeOwnedControlAction / owned_control_action supplies only the qualified enabled programmatic binding result with an explicit action ID. Actual physical dispatch, focus, capture, gestures, cancellation and native scheduling remain unproved.

## Pass 27 resolved interactive appearance

See [Pass 27 handoff](PASS27_HANDOFF.md). The visible inactive owned SwiftUI button direct-delivery domain supplies actual discrete action identities, pressed matrix endpoints and changing-backdrop controls. Optional resolved signed RGB bias and explicit idle alpha are accepted by the existing button appearance/layout path; independent Rust exposes the matching appearance and resolved overlay renderer. The pressed conditional alpha law matches 90 observations. No automatic bias/focus producer, unrestricted idle interpolation, native GPU draw join, or physical hover/force/keyboard/accessibility routing is established. Existing defaults remain unchanged.

The matched private-vector traces retain 58 exact residual-subtraction/descriptor joins, including 24 mixed sparse vectors, and zero nonzero focus pairs. Both event and no-event background interventions produce the same observer targets. All 58 continuous positions match exactly; one isolated zero-seed negative-control position and 67 fixed-light descriptor candidate fields remain discrepant; do not promote event-exclusive optical causality.

Pass 27 strengthening additionally qualifies the explicit two-style Regular light-host white coefficient from the actual mixed sparse style weights: 48/48 mixed samples, including 24 independent held-out samples. The additive resolved style face API preserves caller-supplied black and premultiplied fill and composes with the existing control binding. Single-style white, black/alpha mixing, event-exclusive selection, private nonzero focus and native draw equivalence remain outside that proof. See PASS27_HANDOFF.md.
