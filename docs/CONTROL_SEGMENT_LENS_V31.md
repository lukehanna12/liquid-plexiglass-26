# V31 — mounted UIKit material preview

The existing explicit uikit-motion-preview profile now draws native-derived
track and selection material rather than the AppKit selection paint stack.
The track uses the recovered V27 descriptor, V28 source, native mode-4
field and shared AIR evaluator. The rest source is generated from the
current composed backdrop with the recovered four-tap filters and matrix.
The held material uses the prior held binding with a continuous host
geometry projection. Accessibility and the native-derived motion state
machine remain in the existing mounted UI. Default AppKit controls are
unchanged.

The allocation, scene-luma reduction, branch choice, derivative coverage,
and held/rest interpolation in this host preview are provisional
projections. The track is not yet the full native three-draw plus
key/fill/portal compositor. Native label vibrancy is qualified separately,
but this mounted route retains DOM label production. The finite source
lattice does not establish the strict continuous-resolution standard.
This is not a bit-perfect complete UIKit control, nor an authorization to
promote it to the default profile or production package.

Local browser checks pass CPU and Apple Metal hardware acceleration:
press, lift, retarget, reverse, boundary drag, release, cancellation and
keyboard selection. Both end with zero browser errors. Three additional
tests verify neutral thumb/track on a gray scene in both appearances,
exact same-input capture reuse, changed-scene invalidation and exact
same-lattice final tile equality. Only an immutable input capture is
reused by source identity and exact allocation key; no rendered output
is cached across frames or scaled. The mounted track evaluator uses the
existing lifetime-managed source pool. Thirteen prior V19–V30 tests,
six turnkey interface tests, all 51 type entry points, the installed
consumer, and the independent opaque RGB GPU parity gate pass locally.
