# Cold inner-shadow source
The cold first render produces a shadow source from the inverse A8
mask and native noise, then applies destination-in circular clipping.
Source-over against a transparent clear canonicalizes initial negative
zero; the destination-in multiplication subsequently preserves signed
zero from negative nonzero source values. Native cold clipping uses
four full quads rather than the warm corner-mix triangular geometry.
The independent Metal diagnostic confirmed all 49,152 native words
before the portable geometry correction. With full quads, generated
WebGPU coverage agrees exactly with the Metal diagnostic mask and all
four native shadow attachments agree (180,224 words). Warm shadow
regression remains exact. The mask/noise producer and fractional cold
geometry remain explicit unresolved inputs.
