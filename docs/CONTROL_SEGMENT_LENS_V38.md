# Joined held backdrop

The lossless source capture, generated displacement field and resolved warp
are now evaluated together from the supplied root texture, held lens
rectangle and observed amplitude/selector. No intermediate texture oracle is
used as an input. Fourteen native cases spanning seven distinct geometries,
including a half-point lens origin, match all defined capture, field and
warp words. Both native backdrop passes are represented.

Capture padding outside the admitted domain is cleared; native clamping
restricts the warp to the aligned inner rectangle. The native lossy
compression route is excluded, as are automatic root/label generation and
the remaining background, foreground and final lifted compositors.
