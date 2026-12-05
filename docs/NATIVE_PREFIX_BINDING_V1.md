# Pass 08 | Resolved prefix and draw binding contract v1

Target: 25F80, Apple M2/G14G. Parent 76aa36209ca2b787545208668edf520915653d3f.
The previous native transform, bounds and radius evidence is reused, not
reclassified as universal public producer evidence. No blocked observation
was retried. The retained 2932-byte producer body and 368-byte upload body
are checked at runtime, with the same owned offscreen fixtures. The new
trace reads executed registers, the verified stores, local stack argument
arrays and the actual index-1 upload source within its declared size. It
does not chase descriptor pointers or inspect other processes. The earlier
asymmetric diagnostic is separately labeled (not automatic selection).

## Exact ABI and producer boundary

Each of the twelve little-endian binary32 words in the 48-byte prefix:
0/4 half extents from 0x338–0x340; 8 signed **float**, not integer mode;
12 explicit normal blend (entry s6 retained at stack+0x2c); 16/20/24/28
matrix from the transform branch; 32/36/40/44 materialized lanes. Mode 4
last lane is written zero in the observed branch, unused by the analytic
consumer; mode 5 last lane is the fourth signed radius, not padding.
The local stores 0x60c–0x634 populate context+0xb0; the alternate backend
stores 0x5cc–0x604 populate backend+0x190. Only local branch observed.
Actual 264-byte uploads are aligned by argument 16, not a claim about
arbitrary pointers. The suffix at offsets 48..263 is opaque here. Existing
LPH decoder maps optical fields through base offset 208 (absolute 256);
do not invent padding values. A 272-byte template preserves 264..271
as well; transport tested with synthetic nonzero suffix, not a newly
observed 272-byte native upload. No suffix writer or all-consumed-field
proof, no assertion that trailing bytes are initialized by this producer.
Existing decodeNativeSdfPrefix remains restricted to analytic +/-4/5.

## Same invocation schedule and logical coordinates

32 public processes (16 cases repeated independently), plus four diagnostic
processes (unmodified multi-view and previously authorized asymmetric setter
fixture, each repeated) yield 52 completed producer invocations. All paired
observations match, including 28 public and 24 diagnostic invocations.
Four public processes (collapsed and content-backed cases) have no completed
analytic invocation; this is not absence of all native rendering.
In each positive invocation the trace joins the resolved rectangle, transform
scale, radius word and selected materializer, initial register assembly,
actual stored prefix, split comparison, native helper call arrays, each
draw helper call and subsequent index-1 source upload in the same invocation.
These are CPU-side source uploads, not new encoder/draw-time binding readbacks.
The earlier eight causal CPU/encoder/draw-time mode-4/5 witnesses remain
separate. All 2,496 initial prefix bytes, 576 binary64 logical position
words, 576 binary32 SDF coordinate words, 144 uploads (38,016 bytes)
match independent C/Python/Rust/JS reconstruction, with the optical suffix
supplied unchanged from the first actual upload for each invocation.

40 split-shifted and 12 whole-shifted invocations; local backend only.
Split-shifted: grid helper 0x7a4 (6 coordinates per axis), three quad calls
0x7c8 / 0x7f4 / 0xb20, argument words (16,36)/(64,36)/(20,36);
modes m,-m,m-4. Thus actual 4,-4,0 and diagnostic 5,-5,1 sequences.
Whole-shifted: grid 0x924 (4), quad calls 0x944 / 0xb20,
(4,16)/(32,16); modes m,-m. Exact suffix identity across all calls.
Mode 0/1 are transport words, not newly modeled analytic field modes.

Resolved-only remaining routes, from retained branch instructions:
split-face grid 0x9f8 (4), first (16,16) mode m, second (16 or 20,16)
mode 0 on local branch, comparator at 0xafc with explicit caller limit.
Whole-face grid 0xac8 (2), (4,4) mode m; direct 0xa78, no grid,
one-part rectangle (0,0). These are structural API controls, not live
branch reachability or actual draw counts. Backend-true route is rejected
by version 1. The 60,000-case previous independent C descriptor witness
covers the explicit override/alternate flags, cache and indirect lanes,
clipping and the five route classes; not automatic producer proof.

New additive Rust and JS APIs native_sdf_draw_bindings_v1 /
nativeSdfDrawBindingsV1 and native_sdf_resolved_grid_v1 /
nativeSdfResolvedGridV1 expose bounded prefix transport and explicit logical
grid arguments. The optical template is copied, not mutated. No default
renderer, WGSL field evaluation or authored extension changes. The mesh
helper is not executed by the reconstruction, and actual native mesh/index/
vertex behavior belongs to Pass 10.

## Remaining obligations and handoff

All four primary nodes advance to bounded-native based on the observed
local shifted branch. No immutable baseline operation becomes native-proof.
All unrestricted source, clipping, transform, automatic radius, cache-set,
override/alternate and backend branch selection remain unresolved. The
actual optical suffix producers, nonidentity matrix/scale, nonzero blend,
unshifted live routes and 272-byte native upload remain outside the new
witness. No 264/272-byte full producer closure is claimed. Passes 09–11
must consume exact supplied prefix/suffix and logical grid words at this
boundary and independently establish binding/resource/mesh execution.
Run native/prefix/verify.py, the two native-prefix-v1 tests, and on target
native/prefix/live.py (five public cases twice, --full for all public cases).
