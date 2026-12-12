# Active control feedback binding v5

Scope: owned AppKit/SwiftUI controls on macOS 26.5.1 (25F80), Apple M2, 2x; linear EDR=1. This qualifies observed appearance transport, not an unrestricted native material selector or framebuffer equality.

## Native draw joins

The retained successor tracer records the actual fragment pipeline, shared argument buffer identity/offset/range, EDR buffer and immediately following draw. The sweep retains model, presentation and post-draw model filter graphs. Across Regular, Clear, Prominent, glass-toggle and glass-segmented, both appearances, active and hidden, there are 40 runs of 40 frames (20 trace/baseline pairs). The 1,182 actual glass bindings include 603 analytic and 579 sampled draws. All six appearance-field groups agree byte-exactly with the existing window appearance writer: 7,092 groups / 96,924 bytes. All 3,546 model/presentation/post-model joins agree. There are 102 observed graph changes. An additional 32 scalar fields per draw give 37,824 exact scalar joins, including signed/reciprocal refraction and shadow, bleed and opacity fields, and blur difference weights. Bleed-height reciprocal uses the graph double; the other observed reciprocal lanes use the float32 input. All 1,182 fragment source textures join to the preceding variable-blur writer, and the displacement words recover the observed 0.25 scale (1,064 draws) or 0.5 scale (118 draws, active Clear). Existing blur arithmetic matches every word using the resolved scale. This does not establish a general upstream scale selector.

The fill colors are extended sRGB graph values; decode RGB to linear before multiplying by the original alpha. Shadow uses the combined float32 graph alpha plus SDR shadow opacity in its matrix; RGB is premultiplied by the original alpha. Encoded-space premultiplication misses 60 draws. Resolved faces agree in all 1,182 portable comparisons, with 82 unique descriptors independently checked by Rust across button styles and appearances.

Trace/baseline hashes agree for 568/800 paired frames, including 400/400 hidden frames and all 80 Clear active frames. The remaining active differences are retained, not represented as instrumentation-independent framebuffer identity.

## Integrated defaults

JS and Rust now use the qualified extended-white affine writer for resolved button faces and ordinary glass wrappers, with the qualified combined shadow alpha in default ordinary wrapper matrices. Captured button templates retain non-face operands when an explicit qualified face is supplied. The existing bounded fallback beyond the observed extended-white domain and separate toolbar shadow route remain; no automatic feedback input or animation clock is invented. The historical source receipts remain pinned; the additive successor review binds the updated runtime files.

## Upstream feedback discrimination

Fresh mounts with 56 deterministic test colors, across six runs, yield 160 stages, 320 graph checkpoints, 329 delegate events and 69 observer deliveries. The candidate Display P3 floating-point reduction agrees on 59/69 delivered stages, the rounded BGRA8 candidate on 45/69; one disagrees with both. The same host retained across 88 color stages produces callbacks for all stages. The two control types agree on all 32 common colors, and all 36 common fresh/persistent stages agree. Persistent hosts produce 578 delegate events and 86 observer events; the float candidate agrees on 80/88 stages and BGRA8 on 58/88. Eight persistent stages disagree with the floating-point candidate. Native screen-profile conversion does not resolve these residuals. A prospective half-bin gray sweep produces 52 stages across active light glass-segmented and active dark Regular. All 26 shared gray notifications agree across routes, but only 20/26 per route match direct quantization and only 16/26 match the rounded BGRA8 candidate. None of the standard tested storage candidates (half nearest/truncate, linear-light half followed by sRGB encode, UNORM8/10/16, XR10) closes the residual either; best 20/26. The direct grayscale shortcut is therefore also unqualified. No automatic backdrop selector is admitted.

## Slider rounding discrimination

24 exact-binary-tie sweeps cover the four size families and both directions. All 1,112 physical ties round upward, rather than nearest-even (556 matches). A separate 24-sweep near-tie corpus retains 495/504 matches to the existing continuous blend, including the original residual and eight adjacent-binary-value RTL residuals. The existing projection is retained rather than fitting a new arbitrary rounding rule.

## Next frontier

Resolve upstream notification reduction operands, fresh-mount delivery and active resource selection before admitting automatic feedback. Extend physical joins to the independently routed toolbar, ordinary slider/toggle, and menu popup; then qualify foreground and full optical composite separately.

## Mounted regression

All 63 routes, 137 comparisons and 1,139,636 channels pass on CPU, physical Metal-3 and SwiftShader with the existing diagnostic session; witness counts are identical to the prior cold suite. The cold suite is independent of the session. The session remains diagnostic, not a change to runtime or hosted workflow policy.
