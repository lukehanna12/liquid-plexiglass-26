# Pass 13 | Explicit backdrop reduction and observed target transport

Target macOS 26.5.1 (25F80), Apple M2/G14G. Starting main:
e1aed25aa851e6ed26806efb1b077ee1438b5d32. Pass 11 does not establish
actual internal source resource lineage; Pass 12 establishes owned public
sampling, not private feedback allocation or binding. Neither is promoted
to a native feedback producer proof.

## Retained arithmetic and implementation

The retained QuartzCore scalar callback at 0x18a818a8c compares aggregate
alpha against zero before its Float64 product/fused-add/scale/divide
sequence. The tile callback at 0x18a81890c consumes floor(count/8) complete
groups of eight Float32 luma/alpha pairs; counts below eight initialize
all accumulator lanes to zero. Its horizontal alpha result branches at
nonpositive alpha before luminance division. The existing positive-only
API remains unchanged; the new explicit resolved reduction admits signed
finite words, an independent tile count, and the native -1 sentinel.
Incomplete trailing groups do not contribute. The BGRA byte path reuses
the existing bounded clamp and reduction. This is instruction-derived
finite arithmetic, not a statement that arbitrary signed operands occur
in native captures.

Two separately seeded independently compiled ARM scalar/NEON witness
batches contain 12,288 exact outputs, including 4,096 tile count controls
(3,546 incomplete groups), 1,772 aggregate sentinel cases and 1,329 tile
sentinel cases. Rust, JS and independent Python replay agree exactly.
The independent WGSL tile reducer uses explicit integer binary32
add/multiply/divide rounding (guard/round/sticky) to preserve the observed
operation tree. An earlier ordinary floating-point WGSL candidate differs
at 1,534 of 4,096 results on Apple Metal. The final physical replay has
zero residuals. No claim of a native GPU lowering or private GPU producer.
The WGSL witness is separate from the existing portable optical renderer.

The root and optics/bindings interfaces expose nativeResolvedBackdropReduction,
nativeBackdropObserverTarget and resolvedBackdropDelivery (Rust equivalents
in optics::bindings). The bounded Regular feedback evaluator uses the
same observer-target mapping. Delivery admission is explicitly supplied by
the host (accepted, stale, cancelled); rejected deliveries have no result
or target. This is a safe explicit control boundary, not a claimed native
cancellation/coalescing policy. An accepted finite reduction outside the
unit interval is preserved as raw but not converted into a notification.
No default renderer, authored extension or logical geometry is changed.

## First capture, notification and material target

Owned non-key public CARenderer scenes and retained callback/observer/
descriptor sites yield 16 delegate words, six first observer words and 211
descriptor observations. Each first delegate/observer pair is in the
same observed thread and ordered; two pairs discriminate the 1/64
delegate lattice from the 1/32 material target:
0.953125 -> 0.96875 and 0.828125 -> 0.84375. The other four pairs retain
the same value. All six last descriptor triples (black, white, alpha)
agree exactly with the existing settled branch equations, including two
cross-context branch outcomes. This is not an interrupted-transition
proof or a uniquely identified resource/callback object chain. The
actual aggregate operands, quantizer entry/exit sites and internal source
resource were not observed in these runs. Prior callback restrictions
remain respected.

The initial diagnostic window was not centered; the user reported
possible focus/Dock interference. Those 154 observations and the initial
no-callback trace are retained as potentially confounded, not proof.
Centered, non-key visible-frame reruns provide 300 additional white-initial
observations (154 light, 146 dark; the dark run ended eight frames early).
A separately traced nonwhite initial scene has the first notification and
target but no further callback/descriptor events at the admitted sites
during the four subsequent stages. Independently, 156 centered owned
destination readbacks (78 each appearance) confirm nonvacuous source
changes: red, green, blue, alpha composite, horizontal/vertical split,
checkerboard, geometry and overlap. The unchanged-source stage matches
the preceding settled destination hash. The 136 post-initial observations
retain the primary face despite the changed destination; overlap adds a
second backdrop. The readbacks are public owned destination words and
hashes, never the internal reduction resource. Negative observations are
not evidence for a universal no-update rule.

## Composed optics and remaining dynamic residuals

The six actually observed observer targets and explicit settled branches
drive existing resolved optical consumers at two output densities. All
12 frames change relative to their unbound controls; 4,608 channels agree
between CPU and physical Apple WebGPU within 1.1920928955078125e-7.
No native pixels are fit. The prior four noninterrupted trajectories
still contain 52 differing scalar words: 15 black, seven white and 30
alpha. Alternative face rounding choices do not jointly remove these
residuals, and no unobserved intermediate is substituted. The observed
settled descriptor agreement does not close time-dependent face mixing,
retargeting, arbitrary material selection or vector completion.

## Strict residual and reproduction

feedback-footprint remains open. feedback-reduction, feedback-notification,
feedback-branch, feedback-target and feedback-dynamic-face remain
bounded-native. Zero actual native reduction resource/aggregate-operand
joins; no native footprint, crop, weights, scale producer, async cadence,
stale/cancelled callback identity, cross-branch interruption, or automatic
dynamic face proof. No immutable baseline classification advancement.
Preserve the prior capture and source sampling dependencies.

Run python3 native/feedback-v1/verify.py, node --test
tests/native-feedback-v1.test.mjs, cargo test --test native_feedback_v1,
and LP_NATIVE=1 node scripts/native-feedback-v1-gpu-check.mjs and
scripts/native-feedback-v1-optics-check.mjs on the target. The retained
C witness may be rebuilt using clang -std=c11 -O2 -ffp-contract=off and
arguments 0/1; compare stdout against the two retained TSVs. Source and
report hashes bind the evidence, including the rejected floating candidate.
