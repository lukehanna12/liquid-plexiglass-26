# UIKit segmented lens V6 — hit testing and mounted motion preview

The owned native UIKit provider returns a 70-point mostly-inside margin.
Native ARM64 code invokes bounds inset and containment; closest-segment
lookup first checks the segment frame, then compares Float32 distance
to each rectangle in logical index order. JS and Rust reproduce all 2098
native samples (equal-height unequal-width LTR and RTL, including boundary
and exterior points). The native method and provider receipts are retained.

The additive host presentation adapter uses the V2 analytic spring, V3
state machine and the native hit rule. Center tracks retarget with current
position and velocity. Native animation blocks bind response .2/.85 to
tracking, .4/.85 to settling, .25/1 to lift dimensions and progress.
The host clock processes the logical hang deadline independently of frame
delivery. The finite termination cutoff (1e-5 position, 1e-4 velocity) is
an explicit host choice, not a claim of native C2 scheduling or snap.
Unequal width changes outside lift are direct model assignments, not claimed
native presentation timing.

The opt-in mounted profile is:
```js
ui.glassSegmented(host,{
  items:["One","Two","Three"],size:[300,48],
  segmentWidths:[76,132,92],
  segmentLensProfile:"uikit-motion-preview"
});
```

The profile keeps the existing AppKit selection paint stack as a placeholder
and moves its geometry using the native-derived motion model. No CSS easing
or invented glass filter is added. This is not yet the UIKit optical route.
The existing mounted default and production package remain unchanged.
Only the 48-point enabled-segment route is admitted. Native disabled item,
programmatic selection during active lift/tracking, exact timing and
full UIKit optical composition remain open.

Browser tests exercise real pointer capture, dragging, reversal, elastic
overshoot, outside release, pointer cancellation and keyboard selection.
CPU and real Apple Metal 3 WebGPU pass. The CPU observer can miss an
intermediate frame under render load; the synchronous event retarget
witness and GPU presented intermediate values test continuity separately.
The CPU run also exposed fractional canvas lattice disagreement. Outward
rounding of only the enclosing allocation fixes it without rounding
selection geometry or reducing the sample lattice.
