# Fragment optimization qualification

The combined fixed-stencil unrolling and zero-coverage shortcut is rejected.
On Apple M2, 4,003 float32 words differed although the RGBA8 frames matched.
The isolated zero-coverage candidate retained all 23,232 words and 884,736
bytes on both Apple M2 and SwiftShader. Interleaved completed draw medians
were 2.075 to 2.050 ms (640 x 128) and 7.5125 to 7.0125 ms (1024 x 512).
The smaller difference is within timing noise.

The candidate remains benchmark-only. The existing source API accepts
finite HDR and signed source values beyond the tested range; equivalence
for nonfinite intermediate expressions has not been demonstrated. No
production optical shader, sample count or mathematical coefficient changed.
Reproduce with LP_FRAGMENT=1 node scripts/point-specialization-check.mjs,
adding LP_NATIVE=1 for Apple hardware.
