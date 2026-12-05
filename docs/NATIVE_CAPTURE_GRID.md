# Pass 11 continuation: resolved capture grid and Surface input transport

Target: macOS 26.5.1, 25F80, Apple M2/G14G. Retained instruction source:
Oracle db696c3a43f0d1284103e4059c1cfe01ef7ca484. Prior implementation:
d3e9ffa2bfafea60476f03e966a99e456ea4874d (hosted workflow 47507517639,
all seven jobs passed).

## Local native arithmetic, not the capture producer

The retained capture_backdrop body is 16,772 bytes. At
0x18a681ea4..0x18a681fc4 the selected rectangle path bypasses snapping for
the alternate route or unit step. The admitted finite positive rectangle
path computes a binary64 reciprocal, multiplies origin and extent lanes,
floors lower coordinates, ceils the independently rounded upper coordinates,
subtracts the lower grid coordinates, and multiplies each resulting lane by
the step. This is not direct division or subtraction of rescaled endpoints.
The resolved step, bypass and rectangle are explicit inputs, not inferred
from viewport density. In the selected group rectangle branch, the stores
at 0x18a681630 and 0x18a681834 use the pointer derived from x20+0x228
at 0x18a681570; this is not evidence for another BackdropBuffer scale
write. No general alias or caller proof is asserted.

Independent dyadic replay contains 773 cases (261 discovery, 512 held-out);
160 discriminate reciprocal multiplication from division and 308 discriminate
extent rescaling from endpoint rescaling. Both Rust and JS reproduce the
admitted instruction sequence.

The retained 500-byte prepare_blur_mipmap body at 0x18a8ef9b4 reads a
Surface pointer at x2+0x30 and gates at Surface+0x28/+0x2c. It bypasses
when the Surface is null, a gate is zero, or the Float32 group-other word
is zero. It transports a copied 16-byte rectangle at Surface+0x30
(width from its third lane), and separately loads a uint32 height at
Surface+0x3c. The explicit API preserves that distinction rather than
asserting an atomic snapshot. 160 retained helper-input dimension/scale/
flag joins across six process traces reproduce the existing helper; the
actual rectangle origins and gate values were not retained.

BackdropBuffer+0x18 is the raw capture scale for helper operands.
BackdropBuffer+0x1c is the independent pre-mip cache scale for selected
scale and blur word. The retained MeshTransform reset and emit_filter
multiplication are structurally present alternatives but their actual
execution is not established. The new Surface descriptor requires the
independent pre-mip value on the admitted path. Synthetic distinct-scale
and separately loaded height controls discriminate the transport. No
default renderer, authored extension, or native allocation policy changes.

## Public owned offscreen diagnostics

A persistent public glass view and explicit public CARenderer command queue
allow requested affines to be read back before and after rendering. Discovery
contains 96 observations; 80 confirm nonidentity affines. Two independent
full processes each cover 768 held-out cases: single/overlap/nested/clip,
1x/2x supplied input, 1x/2x owned destination, BGRA8Unorm/sRGB or
RGBA16Float/extended-linear sRGB destination, both styles, six poses and
two synthetic seeds. Working color space is coupled to destination format.

All 1,536 held-out readbacks are nonzero and queue-ordered; 1,280 confirm
nonidentity transforms. All 768 seed pairs discriminate, all 256
six-geometry hash groups discriminate, and 768/768 paired source hashes
repeat. 760/768 paired destination hashes repeat; the eight mismatches
(all first anisotropic cases) are retained without an inferred cause.

Observed owned destination allocation bytes are 114688/409600 (BGRA8
1x/2x) and 212992/802816 (RGBA16Float 1x/2x). They are not the internal
source allocation. The public destination gpuResourceID is reused across
sequential lifetimes and is not a source identity join. Command-buffer
GPU times delimit the owned readback, not capture time. All windows are
non-key. Neither the supplied CGImage, model layer bounds, SDF contents,
nor the public destination identifies the native backdrop texture.

Physical Apple Metal WebGPU qualification covers 24 resolved Surface
queries including independently supplied pre-mip scales, and four
synthetic sourceRect AIR frames at two view densities (3,072 channels;
both grid pairs distinguish). These are portable consumer parity controls,
not native pixel fits or source-coordinate inference.

## Reproduction

```sh
python3 native/observation/verify_capture_grid.py
python3 native/observation/verify_capture_surface.py
python3 native/observation/verify_capture_grid_scenes.py
node --test tests/native-capture-grid.test.mjs tests/native-capture-surface.test.mjs
cargo test --locked --test native_capture_grid --test native_capture_surface
LP_NATIVE=1 node scripts/native-capture-grid-gpu-check.mjs
```

Compile CaptureGridScenes.m with clang, ARC and Foundation, AppKit,
QuartzCore and Metal on the pinned target for fresh owned observations.
The discovery source and raw logs, full logs, exact retained byte census,
independent vectors and receipts are under
evidence/qualification/native-capture-grid.

## Strict residual and qualification boundary

Actual native source resource joins: zero. Actual native capture time joins:
zero. Actual source allocation, crop/origin, padding, density, working
format, resource identity and same-event binding to the consumer are
unresolved. The retained CPU arithmetic is narrower than a source
producer. The public GPU capture destinations were unavailable; prior
blocked private-helper and active-window inspection was not retried.
No alternative route around those restrictions is taken. The original
LG-P-SCALARS closure requires further admitted producer/consumer evidence,
including arbitrary scene policy, reciprocal and alternative writer branches.
source-capture remains open, source-scale bounded-native, LG-P-SCALARS
open. No baseline operation or additional suboperation is closed.
