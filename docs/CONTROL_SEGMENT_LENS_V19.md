# V19 — independent UIKit track and resting selection
The shipped motion preview currently reuses AppKit's solid selection and
wrapper. This pass starts a separate UIKit material producer; it does not
change that preview or declare the mounted control qualified.

On macOS 26.5.1 (25F80), Apple M2, the owned Catalyst test control used
UIKit's glass provider route. Runtime method comparisons show the Mac
provider inherits the UIKit glass provider and overrides the free-sliding
policy among the inspected methods. Some captures explicitly enable the
glass route and/or restore that policy in the owned diagnostic. Neither
is evidence of an unmodified physical iOS run. No iOS 26 simulator was
available in this environment.

The actual outer capsule uses a 48pt glassBackground SDF, radius 24, and
three native draws with part offsets +4, -4, 0. The native source atlas
was 64x64 at 212pt width and 128x64 at 300pt width. Source dimensions and
resolved appearance are explicit inputs, not an inferred selection
policy. The new JS and Rust producers reconstruct all 264 bytes of each
of 15 draw bindings (five appearance/activation/backdrop cases, 3960
bytes). This includes native inactive infinity lanes, blur word, signed
displacement, three half matrix blocks, and zero padding. Reuse the
existing verified window appearance writer; do not fit rendered pixels.

The resting thumb is a separate CABackdropLayer: circular radius 20,
4pt vertical/segment inset, native Gaussian radius 2, light/dark
colorMatrix, shadow opacity 0 in the observed states. Twelve independent
rest and post-release checkpoints across the six owned controls, LTR
and RTL, match the generated geometry and Float32 matrices exactly.
This is a resting geometry/material contract, not the complete blur,
mask, destination-out, vibrancy or composite operation.

Trace and no-trace rest buffers match exactly in both black/dark and
white/light paired runs. Held buffers differ; they were not sampled at
a proved identical presentation time. Retain the discrepancy rather
than attributing it to a confirmed cause. Active rest includes
Tkfh key/fill highlight draws; the subdued rest omits them.
The native resting source passes are downsample_4_frag_lph,
single_pass_blur_3_lph, Tc3sA2Xhfcu_Idst and subsequent composite/label
operations, not a single guessed solid fill.

Raw traces and owned probe builds are retained in
Documents/LP26Research/SegmentLens-20261212-v1/optical-v19.
The compact receipt contains the raw hashes and ordered pipeline records.
Probe sources are in native/control-segment-lens-v19; the shared trace
implementation is from V14. Remaining prerequisites: exact adaptive
track appearance and source capture policy, track highlight and portal
coverage, resting selection blur and destination composite, lifted
optical graph across transients, independent continuous evaluation and
full native-versus-browser qualification. No deployment is claimed.

Validation:
- node --test tests/control-segment-lens-v19.test.mjs
- cargo test --lib segment_track_v1 --offline
