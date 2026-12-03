# Native backdrop feedback | bounded reconstruction

Target: macOS 26.5.1 (25F80), Apple M2. Evidence: `evidence/qualification/backdrop-feedback/`.

The three recovered callback bodies consume resolved operands: a reduced BGRA8 sample; Float32 RGBA aggregate sums with a Float32 scale; or complete groups of eight Float32 luminance/alpha pairs with a scale. The first uses Float32 fused arithmetic, the second Float64 fused arithmetic before Float32 conversion, and the third the observed eight-lane horizontal reduction order. A zero-alpha input returns -1. Only the BGRA8 path clamps the result to 1. An independently compiled ARM arithmetic witness reproduces 8,448 outputs, with exact JavaScript and Rust word parity. This is an arithmetic transcription, not a live measurement of the renderer's inputs.

The owned-process trace joins the QuartzCore notification to GlassEffectBackdropObserver, with identical Float32 words. The native default appearance-context ranges are [0.2, 0.5] (light) and [0.6, 0.9] (dark), in Float32. Below the lower bound the result is dark; above the upper bound it is light; inside the inclusive interval the supplied current scheme is retained. This selector is not the entire material-branch policy.

The native material animation traverses DefaultAnimation and FluidSpringAnimation. Observed parameters are response 0.5 seconds, damping fraction 1, blend duration 0. The native fixed integration interval is 1/300 second. The recovered recurrence advances velocity by a half acceleration step, position by the intermediate velocity, acceleration by spring and damping forces, then velocity by a second half acceleration step. The low-level API exposes pre-settling scalar state. The bounded Regular feedback API projects the recurrence into Float32 and applies the observed scalar norm termination condition. Four joined trajectories (90 post-notification descriptors, 270 face scalars) match within 8.940696716308594e-8 absolute error, with 52 nonidentical scalar words. No claim of bit-identical native animation is made. All four terminal samples settle.

## Use

JavaScript root or `./optics/bindings` exports nativeBackdropLuma, nativeBackdropScheme, nativeBackdropSpring, nativeBackdropFace and nativeRegularBackdropFeedback. Rust exposes corresponding functions and operand types through optics::bindings.

```js
const raw = nativeBackdropLuma({kind:"rgba-sums",rgba:resolvedSums,scale});
if (raw >= 0 && raw <= 1) {
  const n = nativeLumaNotification(raw);
  const feedback = nativeRegularBackdropFeedback(initial,n,scheme,elapsed);
  const binding = nativeControlOptics("regular",scheme,{
    sourceRect,pressed,face:feedback.face
  });
  // Use binding for the captured control.
}
```

The bounded feedback helper requires a resolved 1/64 notification, explicit initial luminance, appearance, and animation time in [0,1] seconds. It maps the notification through the previously established 1/32 material lattice and rejects material-branch crossings. It does not schedule notifications, sample arbitrary backgrounds, or reproduce interrupted animation merging. The scalar completion criterion is not a reconstruction of SwiftUI's full vector-dependent early-finish policy.

Unresolved: native renderer-side spatial footprint, crop and scale selection, GPU aggregation inputs and scheduling; arbitrary color/geometry/material cases; cross-branch transitions, interrupted retargeting and general vector animation completion. Existing default rendering remains unchanged. No native display-equivalence claim is made.
