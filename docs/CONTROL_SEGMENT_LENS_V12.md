# UIKit segmented lens V12 — generated held material bindings

A third independent native capture uses a wider 340-point control,
76/164/100 unequal segments, a 180x56 held capsule and a distinct light
gradient. Together with the original 116x56 and dark RTL 148x56 cases,
the held background and foreground uniform blocks match the generator
on all 6,288 bytes across 30 actual native draws.

The geometry header is the held capsule half width, half height 28,
mesh-part offset (-4/0/4 for background, 0/4 for foreground), identity
transform and radius 28. The texture displacement scale is the Float32
reciprocal of each actual source allocation dimension. The remaining
material operand bytes are invariant for the admitted held profile,
except signed-zero shadow offset and two half bleed-darkening lanes:
(-1,1) when disabled, (1,0) when enabled. The native layer graph exposes
inputBleedDarkenBlend; the wide capture has it enabled. This flag is an
explicit input, not guessed from scheme or lens width. Bleed opacity is
zero in these held cases. The material vector is retained from actual
native binding bytes, not pixel-derived constants.

Across all 12 replay passes, original and V7-normalized operands produce
identical 3,025,088 half words on native Metal. Background replay also
matches the actual native final pass attachments exactly; foreground
attachments contain later highlights, which are not part of that replay.
This broadens the independently validated held material domain. The
generated bindings still require a caller-supplied source allocation,
and the finite normalization is only qualified by these native held
capsule cases. No assertion about transient optical parameters, arbitrary
geometry, automatic bleed policy or the mounted rendering path.
