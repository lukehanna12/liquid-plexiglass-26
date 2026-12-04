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

## Concrete native vector transport (25F80)

The new owned-process causal probes traverse the actual generic spring scale call, the _AnyAnimatableData witness, its VTable, and the DesignLibrary concrete scale implementation at file address 0x24002055c. The retained native instruction bytes identify a Float32 lane at +8, two Float64 lanes at +0x10, and a sparse component representation. The observed scalar scaling narrows the Double multiplier before Float32 multiplication. The five live scale sites supply half step, full step, damping, stiffness and half step. Across two independently mounted light Regular controls, all 50 nonzero Float32 scale words and eight complete early scalar recurrence iterations reproduce bit-for-bit. The existing JavaScript and Rust feedback implementations now have an additional native-derived drift replay. The double pair is zero (including signed zeros) and the sparse region empty in these controls; the later sparse component and norm code is only a static frontier. No generic vector type, branch crossing, final settling or interruption equivalence is claimed. The 52 previous descriptor-word residuals remain unresolved, and the production renderer is unchanged.

See evidence/qualification/native-vector-dispatch/receipt.json and native/verify-native-vector-dispatch.py. The standalone public Float VectorArithmetic probe is independent of the private typed payload; the typed causal join, not the public probe, establishes the active private scalar arithmetic.
