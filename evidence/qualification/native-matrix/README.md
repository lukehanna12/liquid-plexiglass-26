# Target-observed CPU YCC matrix constructor

The retained constants were read from the owned probe's mapped
QuartzCore code/data on macOS 26.5.1 build 25F80 / Apple M2. The
constructor was identified at unslid 0x18a76c358 and its concat helper
at +420. The 4x5 affine transforms use binary32 fused operations.
The four bias columns accumulate with distinct row-specific lane
orders [3,2,1,0], [2,1,3,0], [2,0,3,1], [0,1,3,2]. The premultiplied
fill scales the transform by 1-alpha, adds RGB into the three biases
and adds alpha into the alpha coefficient. The constructor and trace
scripts read only an owned LLDB-launched process. No desktop capture
or private system process attachment is required.

The four independent native traces record 120 entry/output joins with
2,400 exact float32 words. They cover face, bleed and shadow controls
observed on the Regular rectangle route, and all 27 earlier adaptive
packed face bindings are reproduced. The Rust test fixture is the
same set of observed words, formatted for dependency-free test access.
This is bounded native CPU arithmetic, not proof of the unrestricted
adaptive input selector, native GPU execution or display equivalence.
