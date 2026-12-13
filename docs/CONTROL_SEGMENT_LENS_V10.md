# UIKit segmented lens V10 — aligned source texture production

Six native source producers in the original held trace are directly joined
to their preceding framebuffer snapshots, mesh transforms, scissor and
attachment allocations. TimgA2Xhfcu_Isrc is a clipped, one-to-one integer
copy. In the mixed producers the following A2Xghfc draw has config image
function 3, ordinary source-over, all-one vertex color and an aligned
rectangular source. The exact arithmetic is half(src + half(1-src.a)*dst),
with contracted multiply-add. The clear color is zero in the defined
scissor. Outside the cleared region allocation padding can remain stale or
nonfinite, so this API returns only a compact defined rectangle.

An independent native Catalyst holdout with dark appearance, unequal widths
76/132/92, RTL and a gradient backdrop repeats all six producer types with
different allocation dimensions. Original 686,592 and holdout 802,600
defined half words match in JS and Rust. 280,280 undefined allocation words
are explicitly excluded. The two mixed original passes alone match all
310,528 words; without rounding transmittance first 576 words differ.
No fitted parameters. Captured vertex and texture bindings establish the
integer transforms; original source regions and full raw trace are retained
in the local archive. The compact fixtures contain the reachable native
source words and exact native target words, with SHA256 bindings.

The new explicit capture primitive preserves signed-zero direct copies,
validates reachable finite words and alpha, rejects source reads outside
bounds and avoids interpreting stale padding. It does not claim to select
the native allocation size automatically or reproduce the upstream
framebuffer contents, fractional transforms, or full mounted optics.
The V7 evidence test files are read at runtime rather than include_str,
so excluded research fixtures do not break a packaged Rust build.
No production/default changes.
