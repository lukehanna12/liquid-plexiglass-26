# UIKit segmented lens V11 — negative warp and raster interpolation boundary

Eight isolated and composited warp encoders across the original held
and independent dark unequal-width RTL gradient traces were replayed
with captured texture bindings, mesh, viewport, scissor, constants and
destination. Both the original shader and an independently authored
Metal fragment match 365,352/365,352 scissor words across all eight native
passes, including inner-glass and content negative displacements.

The existing JS/Rust warp evaluator with ideal analytic center coordinates
misses 21 words on curved boundaries. An owned diagnostic Metal fragment
using the same captured native vertex stage reads actual interpolated
Float32 sourceUV/fieldUV, field sample, warpedUV and source sample.
On actual raster-interpolated coordinates the existing consumer matches
all 290,536 active words in both JS and Rust. Outside the drawn mesh the
isolated replay remains clear. No change to the native-derived equations.
The compact fixtures include actual coordinates, isolated expected words,
and finite texture views. The holdout contains 6,144 nonfinite allocation
words; all nonzero Q8 sampling weights were checked against the original
texture data before excluded nonfinite words were replaced by zero.
No invalid tap has nonzero weight in the admitted queries.

Compositing the separately rounded isolated source with half-rounded
transmittance and FMA matches 365,347/365,352 words, not the native
fixed-function source-over exactly. Five adverse examples retained.
The complete native Metal replay uses actual hardware blending and
is exact, but that does not prove portable blend precision. Automatic
interpolant production and the extra draws after the content warp in
encoder 92 remain unresolved. The mounted appearance is unchanged.
Full raw captures and diagnostic outputs retained in the local archive.
