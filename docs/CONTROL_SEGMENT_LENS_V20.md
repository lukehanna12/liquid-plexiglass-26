# V20 — finite native resting backdrop filters
Owned Catalyst probe on 25F80 / Apple M2, explicitly selecting the UIKit
glass route. Multicolor source stripes replace the flat color of V19.
The native Metal draw sequence captures downsample_4_frag_lph and
single_pass_blur_3_lph, then Tc3sA2Xhfcu_Idst. Static AIR confirms the
downsample performs four ordered half FMAs; the narrow filter uses four
half samples, three half adds, and one half multiply. Captured unpremultiply
is disabled and EDR is 1. Source UV, offset, weight and allocation are
explicit. Native half sampling is reused; no Gaussian approximation.

An owned diagnostic gate skips only the color-matrix draw. Its resulting
narrow surface is compared to the explicit portable filter. All nine
draws (six downsample, three narrow; 24,312 defined half channel words)
match exactly. Comparison is restricted to the intersection of the
actual quad and scissor. Unreachable nonfinite allocation padding is
normalized in the fixture only; defined source taps are checked at runtime.
The trace and raw source digests are retained. No raster cache is added
to the continuous rendering path.

The next shader is the native destination color-matrix route. The exact
12 half column-major matrix operands at offset 208 were captured in
light and dark. Light and subdued paired source snapshots agree across
the gated/ungated runs; dark snapshots differ, and are not used for
matrix comparisons. Five arithmetic candidates did not reproduce all
matrix words. The live matrix arithmetic and subsequent masks/portal
composition remain open, as do the adaptive track appearance producer,
continuous rendering and physical iOS validation. No production change.

The new JS filter is tested against all nine fixtures. The Rust counterpart
passes constant-source and defined-domain rejection tests; Rust native
fixture replay is not claimed by that unit test. Raw native AIR and traces
remain locally in optical-v20. The committed extraction receipt records
the AIR hashes without shipping extracted AIR.
