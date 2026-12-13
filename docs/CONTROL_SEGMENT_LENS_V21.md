# V21 — exact resting destination color matrix on G14G
The V20 shader's static AIR had insufficient contraction ordering detail.
The owned trace identifies Tc3sA2Xhfcu_Idst. The matching native
QuartzCore GPU object was resolved from the applegpu_g14g slice by the
metallib name and object/pipeline tables. Its 236-byte text was decoded
using the pinned applegpu disassembler (local only, hash retained).
The instructions show half multiply and three half FMAs. Red and green
accumulate R,G,B,A, blue accumulates R,G,A,B. The actual shader also
has a nonfinite input guard and final varying coverage multiply.
The finite API rejects overflow of the guard, and covers the observed
unit coverage. The explicit packing converts the public graph's
row-major matrix into the 12 half column words at offset 208.

Two independently gated V20 input/output pairs have equal upstream
source surfaces and reproduce 2,592/2,592 native channel words in JS
and Rust. Other arithmetic candidates and direct generic MSL did not
match the blue channel. No output-driven coefficients are introduced.
No extracted binary, third-party code, or disassembly is shipped.
The remaining root composite, source mapping, adaptive track state and
mounted continuous renderer are not qualified.
