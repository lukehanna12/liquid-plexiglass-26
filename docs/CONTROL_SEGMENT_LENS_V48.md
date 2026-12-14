# Resolved held label capture
The native warm label stage draws backdrop-aware vibrancy (selector 42)
into a cleared offscreen attachment, not onto the root. The matrix is
the same native scheme-dependent 4x5 matrix as resting vibrancy, but
the sampled background and composition destination differ. The explicit
A8 glyph source is sampled at the native two-times geometry with the
existing G14G Q8 sampler. The source alpha and the root sample are then
composited into transparent storage. Four native captures (dark, light,
half-point glyph position, repeat) match all 180,224 half words.
The native text glyph source remains explicit, not a captured optical
intermediate. This does not qualify arbitrary labels at the capsule
boundary or native text rasterization itself.
