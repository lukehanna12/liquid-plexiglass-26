# Complete finite grayscale lattice selector

Exact target: macOS 26.5.1 build 25F80 / Apple M2. Fifty-two fresh owned
SwiftUI CARenderer processes extend the fourteen retained 64-point
grayscale grid cases to all 33 uniform sRGB grayscale levels in both
light and dark appearance. Every new process records three filter
observations, including the settled frame 7.

The formula uses an explicitly supplied integer level 0..32. Its
measured white-fill boundary is 7 in light appearance and 29 in dark
appearance. The conditional endpoint and fill formula differs by at
most one float32 ULP in these controls; all 66 reconstructed packed
half-row bindings match the native filter-derived reference exactly.
This is not an additional set of direct native packed matrix captures.
The exact constructor is independently verified by the native-matrix
and adaptive-face-binding receipts.

Both portable implementations expose an explicitly bounded selector
for a 320x64 static untinted Regular capsule with a uniform lattice
backdrop. The default renderer is unchanged. Arbitrary colors,
off-lattice inputs, different geometry, interactive and tinted glass,
brightness reduction, feedback and dynamics are not established.

The fixture is derived from measured filter scalars through the
verified constructor, never used as a lookup table in production.
