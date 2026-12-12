# UIKit segmented lens V5 — explicit displacement profile

Owned Catalyst UIKit glass lens, same V1 provider substitution. Selector 65
of fixed_frag_lph_cph calls sdf_glass_displacement. The retained AIR defines
the half signed distance/normal/coverage input, half height, curvature,
offset, edge offset and rotation, float fwidth coverage, circular response
and half output multiplications. The explicit JS and Rust profile consumes
these operands and does not infer native geometry or derivatives.

Actual encoder 42: the mesh and native specialized geometry branch supply
the SDF operands. Native selector 65 direct specialization (blend 62)
reproduces the captured unblended field, 25,984/25,984 words. The portable
profile consumes the retained geometry and quad fwidth, matching all
25,984 words independently in JS and Rust. This is not an end-to-end
geometry producer proof.

Encoder 54: direct specialization matches 20,931/24,128 live words.
Portable profile matches 24,052/24,128 direct-specialization words;
maximum residual 0.0000152587890625. It remains an adverse native
composition/precision witness. The independent authored Metal candidate
uses AIR float and half operations and physical capsule coordinates.
Its 42 geometry matches 24,962/25,984, its 42 field 25,178/25,984;
54 geometry 23,319/24,128, field 23,649/24,128 against direct output.
Neither geometry route is claimed bit-exact. The authored candidate and
native specialization probe are retained for successor research.

No default rendering or production change in V5.
