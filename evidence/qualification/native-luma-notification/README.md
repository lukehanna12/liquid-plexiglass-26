# Native luminance notification and settled material handoff

Exact target macOS 26.5.1 build 25F80 / Apple M2. QuartzCore
update_backdrop_luma block at unslid 0x18a8f1d58 uses f32 multiply
by 64, FRINTA (nearest, ties away from zero), and multiply by 1/64.
The 28-byte instruction sequence and callback constants are read
from the mapped native image. The notification delegate call is
observed at 0x18a8fb198. The upstream GPU compute/tile callback
bodies were inspected but did not execute in the owned probe.
No system process attachment was performed.

Eight fresh owned SwiftUI capsule processes retain 23 notifications
and 208 descriptor observations. The settled descriptor-derived
half rows exactly match the existing bounded material lattice
when the notification is rounded to its nearest 1/32 level,
with positive ties rounded up. Native notifications of 0.3125 and
0.875 explain the two prior double-rounding counterexamples for
source grayscale 0.3203125 and 0.8828125. This separates resolved
notification values from source grayscale. Red, green and blue
controls are included. Intermediate descriptor values vary; they
do not establish a timing law, especially under LLDB.

The explicit API accepts a supplied unit luminance scalar or a
supplied 1/64 notification, never an inferred source-pixel brightness.
The latter is a bounded settled Regular capsule model with eight
direct native joins, not proof of every reachable native mapping.
The original default renderer is unchanged.
