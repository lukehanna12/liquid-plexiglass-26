# Pass 11 | Resolved backdrop capture descriptor, partial qualification

Target: macOS 26.5.1 / 25F80 / Apple M2 / G14G. Starting main:
f4029c6d972ac510f9ff78193eb73159522db320. Oracle:
db696c3a43f0d1284103e4059c1cfe01ef7ca484.

## Implemented

`nativeCaptureScale` / `native_capture_scale` consume an actual resolved
Float32 layer-scale word and uint32 reciprocal control. For zero control,
clamp the widened word to [0.01, 1] and narrow to Float32. Otherwise divide
Float32 1 by the unsigned control converted to Float32. The latter branch
is instruction-derived; retained public traces exercise control zero only.
Nonfinite inputs are rejected. Twenty original causal capture/cache/Surface
joins are independently verified; the raw Oracle witnesses are pinned to
their source blob and SHA-256. No new native scale observation is claimed.

`nativeCaptureDescriptor` / `native_capture_descriptor` compose this resolved
scale with the existing read-back affine axis-image norm, blur caller and
integer helper padding/alignment operations. The actual Surface flag word
must agree with the admitted creator branch, including its explicit global
gate. The output is a resolved CPU helper descriptor, **not a native texture
allocation descriptor**. Model-layer bounds and SDF content image dimensions
are not accepted as substitutes for the actual integer helper bounds.
Output density and magnification do not participate. Source crop coordinates,
dimensions, format, capture time, and content/resource identity remain
explicit host inputs to the optical renderer where supported; this function
does not infer them or change the default presentation path. No shader,
authored extension or existing native scalar law is changed.

The regression controls discriminate two different padded helper rectangles
with the same selected Surface scale, the explicit global mip gate,
nonidentity effective affine, empty bounds and contradictory Surface flags.
Rust and JS independently compute the resolved descriptor. This is a
CPU producer, with the existing optical operand consumers unchanged. Pass
its captureScale and surfaceFlags into the existing blurContext preMipmapScale
and surfaceFlags fields, using the same effective readbackAffine. The
new GPU regression checks this explicit handoff to the optical consumer.

## Fresh owned public diagnostics

`native/observation/CaptureCapability.m` queried the public Metal capture
capabilities on the pinned target: both GPU trace document and developer
tools destinations reported unavailable. No override, bypass or retry
of prior blocked inspection was attempted.

`native/observation/CaptureScenes.m` generated 48 offscreen public
CARenderer cases, repeated in two processes: single, overlapping, nested,
affine-requested, clipped and no-glass controls; independently varied
owned CGImage density and owned destination dimensions (1x and 2x), and
two discriminating synthetic input patterns. The two repeats yielded
96 nonzero owned destination readbacks; 48/48 source and destination hash
pairs repeated, and 48/48 within-run seed changes changed destination hashes.
All windows were non-key. Model-layer counts were 1, 2, 2, 1, 1, 0,
respectively. Affine readback was identity in every case: the attempted
transform was not admitted. The initial fixture emitted one row and
crashed during teardown; its row is preserved separately. Explicitly
disabling release-on-close fixed the fixture lifecycle.

The owned CGImage is an explicitly supplied synthetic input, not the native
internal capture texture. The BGRA8Unorm destination is a public render
target, not the source format. Requested time is not GPU capture time.
No internal resource binding, crop, padding, allocation, actual source
density, source-to-consumer identity, or intermediate sample word was observed.
Hashes of owned output are diagnostic only, not a pixel fit or a native
equivalence witness. No active-window analysis was performed. The receipt
records zero actual native source resource joins.

## Reproduction and residuals

```sh
python3 native/observation/verify_capture_descriptor.py
node --test tests/native-capture-descriptor.test.mjs
cargo test --locked --test native_capture_descriptor
```

Compile the two owned Objective-C probes with clang, ARC and the frameworks
Foundation, AppKit, QuartzCore and Metal on the pinned target; execute in
an isolated temporary directory. No unsupported capture destination is
needed for these public diagnostics.

The full assignment is not satisfied: source-capture remains open;
source-scale remains bounded-native; LG-P-SCALARS remains open. No baseline
uncertainty or additional operation is closed. The next required evidence is
a supported same-event join of actual native source allocation, crop, format,
source density, timing, and binding to the consumer with independent
nonvacuous inputs. Neither model bounds, SDF content CGImage metadata, nor
the public destination texture can establish that. Preserve these residuals
for downstream sampling, feedback, blur and compositing passes.

Continuation evidence and the narrowed local grid/Surface ABI are documented in [NATIVE_CAPTURE_GRID.md](NATIVE_CAPTURE_GRID.md).
