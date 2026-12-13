# V26 — native label A8 and vibrancy

Two paired native captures have identical upstream track attachments and
resting-thumb source attachments (dark 212pt LTR, light 300pt RTL).
The tail is gated after labels in the owned diagnostic. The captured
label geometry is a 2x A8 source with vertically inverted texture
coordinates. The normalized integer source interpolates in Q8 weights
before conversion to binary16; converting individual texels to half
before sampling disagrees with the native output.

The native label color matrix is identity RGB with a +1 dark or -1
light bias, and native half alpha multiplier .95 in dark / 1 in light.
The existing finite vibrant source-over helper applies these operands.
The portable label stage matches every word in two root attachments
(833,600 words). Five native glyph textures are retained only as
test fixtures, not runtime inputs or precomputed renderer output.
The light 212pt capture is excluded because upstream attachments
changed across the paired runs. Glyph production and the final tail,
continuous resolution independence and lifted composition remain open.
