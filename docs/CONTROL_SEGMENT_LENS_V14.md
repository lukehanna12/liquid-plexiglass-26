# UIKit segmented lens V14 — exact native displacement field storage

The former V5/V13 cold inner-warp residual has a causal explanation.
The public MTLTexture.compressionType and allowGPUOptimizedContents
properties were added to the owned tracer. Three fresh original,
unequal-width RTL and wider light captures expose five field passes each.
The cold inner-warp field is private lossy RGBA16Float (mode 1), all
other observed field targets are lossless (mode 0). The first original
field's earlier alpha overshoot to 1.0625 is the known hardware storage
signature, not an error in the displacement profile.

The V13 independently authored Metal geometry and displacement are
rendered with the actual captured vertex route. The generic compositor
A2Xghfc image65/blend3 path canonicalizes signed zero when compositing
onto the transparent cleared destination; the specialized Tdgd route
retains signed zero. The authored implementation applies this distinction
only on the actually observed generic draw. The output is then stored
through an owned render-target texture with the publicly observed
compression mode and read back by Metal blit. All fifteen defined
scissor rectangles, 490,176 half words, are exactly equal to actual
native live field attachments. The earlier adverse field is now exactly
reproduced, including its formerly nonzero and signed-zero discrepancies.
No fitting of optical coefficients or geometry to pixels.

This closes the native mathematical field plus native storage path on
the three owned held configurations, including both cold and warm
shader-selection cases. It does not establish a portable lossy AGX
codec, a universal compression-selection policy, automatic native
vertex interpolation, or an integrated mounted control. WebGPU cannot
simply request the Metal compression mode through the standard API;
do not claim portable bit equality. The complete native captures,
authored outputs, alternative storage results and probes are preserved
in the local archive; compact native expected words and exact receipt
hashes are retained here. No production/default renderer changes.
