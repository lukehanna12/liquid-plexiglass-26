# UIKit segmented lens V8 — opacityPair fragment

The owned Catalyst lens was captured at controlled lift property values .125,
.5 and .875. Intermediate presentation uses additional offscreen and
compositor passes, not simply a crossfade of the two endpoint images.
A separate owned CARenderer probe isolates CAFilter opacityPair on overlapping
solid rectangles, with independent transparent, opaque and translucent cases.
The native pipeline is TopaA2Xhfcu_IsrcM1; its uniform contains the half amount
in all four lanes at offset 208. The generic native AIR selector 85 supplies
the exact compensation equation. For active fragment input premultiplied
half RGBA C and half p: denominator = half(1-p*C.a) with contracted multiply-add,
scale = half(half(1-p)/denominator), result = half(C*scale).

An independently authored Metal shader and JS and Rust arithmetic match all
1,024 active native words across the initial dyadic sweep, independent
non-dyadic color/amount holdout, and near-endpoint sweep. An implementation
that rounds the alpha product before subtraction matches only 994/1,024.
Native rendering at p=.998 still executes the filter, while .9985 and
above in the tested host cases are pruned to transparent. The p=.999 native
trace omits Topa. This establishes an observed host pruning bracket, not
a universally qualified scheduler cutoff. The active API rejects p=1
(including rounding to half 1) rather than silently dividing by zero.

This is explicit filter arithmetic; automatic group capture, composition
with the lens content/label portal and the complete mounted optical path
remain unqualified. Raw native traces and intermediate captures are
preserved in the local research checkpoint. No default or production change.
