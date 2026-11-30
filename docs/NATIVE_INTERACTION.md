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