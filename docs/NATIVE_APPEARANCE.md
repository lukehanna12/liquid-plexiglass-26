# Native appearance operators | retained AIR evidence

The prior implementation exposed measured native static tint and button matrices but did not numerically consume them. The pinned Oracle at 9ba14d6e18442cd2b833a64a2983d9783f38d8aa includes three recovered static helper bodies from the 25F80 / M2 / G14G QuartzCore default.metallib fixed_frag_lph_cph program. The exact retained record is copied without changes into evidence/qualification/native-appearance/clock_text_effect_operators.json (Git blob 72356fa22f6fc7e3d3b7a78c4e209067f29e8a43). The executable counterparts are independent Rust f64, JavaScript binary64 and WGSL f32 real-arithmetic models. No native fast-math half execution claim.

- vibrant_color_matrix_sover: unpremultiply sampled RGB using native half epsilon 0x068E, apply 4x5 affine map including input alpha, clamp transformed alpha, premultiply and multiply by source coverage, optionally clamp signed straight RGB to [-0.75, limit] or preserve hue by peak scaling, then source-over the sampled destination.
- backdrop_aware_vibrant_color_matrix_sover: identical matrix and foreground operations, but use the separate explicit destination for source-over.
- sdf_key_fill_highlight: normalized field normal, signed distance with supplied offset, two independent width/falloff/direction/threshold gates, explicit derivative coverage with native float32 floor, discard at the native epsilon, and separate gain-normalized premultiplied key and fill colors. The unused field component remains unused. No authored rim, illumination direction or gain is inserted.

The public matrix interface interprets a 4x5 row-major measured CAColorMatrix as the mathematical affine map; AIR uses five half4 columns. This interpretation and the use of continuous arithmetic are explicitly non-native packing/execution assumptions. Shader selection, native uniform producer, actual graph ordering, clamp policy and per-layer source coverage remain host-resolved. Tint hue creation and native event timing are not identified by these helper bodies. The existing portable presentation route is unchanged for unresolved cases.

The static Regular capsule path now has a direct bounded resolved-luminance entry point. Native 25F80 realized size observations establish adaptive behavior through 64 points and static behavior at 64.5 points. The 25 controls span horizontal, vertical and square capsules and two grayscale values; the existing 66 lattice and eight notification controls supply the conditional settled arithmetic. The 32..65 point geometry extension is a bounded mathematical generalization; the gap (64,64.5) is rejected, never silently interpolated. The host provides realized dimensions and resolved 1/64 native notification, not source RGB or display density. The caller refreshes the binding if geometry, backdrop or state changes. No unrestricted native layout snapping or feedback producer is asserted.

## Verification

The source test verifies the retained Oracle record and helper digests, checks mathematical controls for both vibrant variants, signed/hue clamp, measured button/tint matrices, highlight discard and normal invariance, and all 25 retained settled geometry observations. Rust/JS and WebGPU tests execute the same independent inputs, not pixel fitting. The Apple hardware variant is available with LP_NATIVE=1. No complete native framebuffer equivalence follows from backend parity.

The recovered exact C-stage compositor operators additionally have an independent WGSL implementation, not merely a JS/Rust diagnostic. See COMPOSITOR.md.

Pass 16 adds a host-confirmed inactive public capsule descriptor-to-matrix
selection in the window foreground interface. The observed tint gradient
and destIn mask own distinct layers; the inactive vibrancy model is
hidden. The independent consumer still requires actual sample/destination
and coverage operands. See [NATIVE_TINT_V1.md](NATIVE_TINT_V1.md) for
the new exact model words, automatic zero-alpha route and unresolved
positive-opacity output residuals.

## Inactive positive tint half execution

See [NATIVE_TINT_V2.md](NATIVE_TINT_V2.md) for the independently verified bias-first G/R/B fused-half sequence, resolved public HDR alpha handoff and same-frame paired mutations. Active hue and arbitrary mask/source lineage remain unqualified.
