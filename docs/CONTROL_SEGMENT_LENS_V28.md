# UIKit segment track source V28

On three independent M2/25F80 owned native runs (wide active light, narrower active dark, subdued dark), the current root attachment was sampled by the four-tap quarter-rate capture, then the native copy-base/first diamond mip kernel. All defined capture texels and every word in both produced mip levels match the observed native textures exactly. The input is a live root attachment plus explicit allocation, projection origin, draw rectangle, and copy bounds, not a cached native output.

The compute ABI was checked against local AIR field metadata: signed short2 source base at offset 0, signed short4 source clamp at offset 8, destination sizes at 16 and 20, mip level at 24, and no-base flag at 26. The observed flag is zero and the destination level is one. Padding outside the defined draw is deliberately excluded; two captures contain nonfinite undefined padding. The copy bounds are required to stay inside defined texels.

The V26 paired ungated dark and wide recordings also matched their gated final-tail recordings exactly (both full final attachments); this is a bounded observation on those opaque scenes, not a proof the tail can generally be omitted.

Not closed: automatic geometry/ABI generation, track SDF draw and highlight/portal composition, lifted composition, dynamic label production, arbitrary-scene luminance reduction, mounted continuous renderer, production deployment.
