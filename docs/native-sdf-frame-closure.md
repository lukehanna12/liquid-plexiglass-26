# Captured SDF frame route

This opt-in route preserves captured analytic geometry instead of reconstructing geometry from a public shape descriptor. The existing default route remains unchanged.

- JavaScript: pass `capturedSdf: {center, unitsPerPoint, ySign, fwidth}` to `renderResolvedFilterFrame`. The original 48-byte prefix is read from the resolved template, whose geometry lanes are not mutated by the selected-input filter producer.
- Rust: use `native_filter::Binding::render_captured_sdf` with `CapturedSdfMapping`.
- The source rect maps logical pixel centers to texture coordinates. The explicit native position is `[(x-center[0])*unitsPerPoint, (y-center[1])*unitsPerPoint*ySign]`. Native shadow offsets are converted back to logical coordinates only for precision guards.
- The captured mode, half extents, four private lanes, normal transform and radial blend determine the continuous field. Negative modes suppress the face and retain the shifted shadow. The explicit derivative width is in native field units.
- Unsupported headers, nonfinite operands, exhausted coordinate precision and multiple-surface captured-SDF unions fail closed.

## Evidence and scope

The eight Oracle witnesses (four mode 4 and four mode 5) retain the original CPU function bytes and causal producer/upload/binding/draw joins under `evidence/qualification/native-sdf-joins/`. The original Oracle verifier is retained byte-for-byte. The portable qualification checks its hashes and causal relationships, then replays the actual prefix values through analytic fields and CPU/WebGPU optics. It does not assert that portable output pixels equal the native GPU output for these joins.

The frame route has synthetic signed-mode and asymmetric-corner coverage in both CPU implementations, with actual captured prefix tests in WebGPU. It is a continuous reconstruction, not a proof of all native finite-precision shader arithmetic or a public-to-private SDF producer. Native derivative reconstruction and unconstrained mode families remain unresolved. No default native-routing claim is made.

Pass 10 [mesh and explicit final sampling](NATIVE_SDF_MESH_V1.md) adds exact bounded CPU vertex/index execution witnesses and direct native SDF GPU diagnostic execution. Observed 1x and 4x sample positions and measured independent affine/quad/fragment differentials do not infer unrestricted native derivative widths. Continue supplying explicit resolved width and preserve continuous geometry.
