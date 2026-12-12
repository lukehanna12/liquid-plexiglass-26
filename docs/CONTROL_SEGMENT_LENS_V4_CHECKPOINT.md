# UIKit segmented lens V4 research checkpoint (not a qualified portable renderer)

Preserves the complete native research checkpoint through the displacement
capture, including original gesture, scalar, timing, filter and Metal
records, rejected experiments, probe source, and raw render intermediates.
The compressed archive and per-file SHA-256 manifest are in
evidence/qualification/control-segment-lens-v4. The original local Git
bundles are excluded because their commits are ancestors of this commit.
No system framework executable, AIR binary, or compiled probe is shipped.

The locally extracted displacement_map_lph AIR confirms the following
contract: sample the half RGBA field at the mask UV; subtract the two
neutral offsets from RG promoted to float; multiply by the two rows of
the displacement matrix; add the source UV; apply the upper UV clamp;
sample the half source; multiply all four channels by field B coverage
and multiply RGB by the half EDR operand. The buffer ABI is eight
float32 words (matrix, clamp, neutral offset), with a separate half EDR
word. The vertex shader supplies independently transformed source and
mask coordinates.

The live rest/held trace captures exact operand bytes and mesh bindings
for each displacement draw. In the held trace, two backdrop transforms
use +9 points normalized by the 128x64 source allocation; the content
warp includes -17.5 points normalized by actual source allocation and
the final composed warp has a different effective normalized matrix.
These are observed bindings, not inferred general producer rules.
The native field producer, exact sampling/finite arithmetic and complete
portable optical parity remain unresolved. No runtime code is changed
by this checkpoint.

The prior V1–V3 commits admit only bounded model geometry, scalar spring
flow and explicit-hit lifecycle; they do not enable the new glass lens
in the default Canvas renderer. The archive is research evidence, not a
production package dependency.
