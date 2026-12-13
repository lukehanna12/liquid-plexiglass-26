# Held displacement raster and fused composition

The resolved finite warp plan generates all vertex coordinates, projection,
texture transforms, indexed triangles, and displacement uniforms from the
attachment origins, dimensions, valid source extent and amplitude. It does
not use a captured interpolant image or a fitted image-space transform.

The Apple Metal WebGPU test matches all eight V11 cases: **365,352** scissor
words for each of the interpolant, isolated warp, and composited output
comparisons. The compositor uses hardware linear texture sampling, explicit
half conversion, a half fragment output and fixed-function premultiplied
source-over in a single draw. Five discrepancies in the two-pass half
intermediate route vanish when that intermediate is eliminated; a float
fragment output is also not interchangeable with the half output.

Inputs and output oracles are retained from V11; its source sanitization
excluded only unadmitted nonfinite taps. V37 verifies resolved finite
geometry, not automatic allocation, full lifted rendering or continuous
resolution independence. The native compressed displacement field remains
an explicit input where compression occurs.
