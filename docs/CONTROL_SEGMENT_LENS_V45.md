# Native held shadow and corner
The isolated native content shadow is an inverse A8 mask, sampled over
a nine-patch geometry, with 0.12158203125 half opacity and 2^-13
noise scale. BGRA8 noise uses attachment-local integer coordinates
modulo 32. Alpha adds the separately scaled noise except at endpoints.
RGB contracts the scale and original alpha to half first, then
multiplies by the centered half noise channel. This ordering closes
the last subnormal RGB differences. Native source inputs are captured
from a fresh owned Catalyst probe and are explicit parameters, not
embedded runtime assets. Three independently gated original/RTL/wide
cases match all 327,680 shadow words and 327,680 final corner-mixed
words, using generated GPU corner coverage, including unchanged areas.
This qualifies integer-origin finite geometry only. Source generation
(mask, noise), fractional origin and full content assembly remain open.
