# UIKit glass segmented lens: bounded successor V1

This research distinguishes AppKit discrete picker behavior from the UIKit
glass style. The owned Catalyst app explicitly enables the native glass style
and substitutes the general native provider's allowFreeSelectionSliding method
for the Mac provider's override. No system setting, external application or
framework binary is changed by the probe. This is not a direct iOS device
qualification. Native-event injection exercises the actual control handlers.

## Admitted target geometry

For 48-point-high controls, resting selection is segment width minus 8,
height 40; lifted is segment width plus 16, height 56. The target center
is the initial segment center plus accumulated finger delta, except at
outer segments where native binary64 operation order applies a 12-point
rubber band with literal coefficients -0.55 and +0.55. The physical first
and last segments, not logical order, determine edge direction.
All 66 retained equal-width, unequal-width and RTL native drag witnesses
match exact binary64 center and size in JS and Rust. The explicit hit index
is an operand; closest-segment and disabled-segment policy is not inferred.

## Interaction and optics frontier

The native selected segment lifts on touch-down; a different segment tap
commits on release with a temporary lift. Drag release commits and un-lifts;
cancel returns to the original selection without an action. The native
lens spec stores a 0.22-second hang, critically damped lift response 0.25,
and backdrop/content displacements 9/-17.5. Selection behavior settings
store damping 0.85, response 0.2 while moving, 0.4 settling. These are
captured settings, not a qualified reconstruction of C2 integration,
retargeting, presentation timing or spring smoothing.

Full owned window CARenderer rest/held captures match uninstrumented
renders byte-for-byte (833600 bytes per frame). The held trace captures
backdrop displacement, displaced content portal, lens background and
foreground shaders, and key/fill highlight. The receipt retains 16
native argument blocks and the selected layer graph; the original
Metal trace and raw intermediate snapshots remain in the local research
checkpoint. This is native execution evidence, not portable optical parity.

The additive API deliberately leaves existing AppKit reducer and layout
unchanged. Disabled middle tracking, presentation springs, lift progress,
blur, compositing and dynamic optical replay remain unqualified.
No new pixel-fitted timing curves are introduced.

Evidence: evidence/qualification/control-segment-lens-v1/{drag.json,drag.tsv,receipt.json}.
Raw checkpoint: Documents/LP26Research/SegmentLens-20261212-v1.
