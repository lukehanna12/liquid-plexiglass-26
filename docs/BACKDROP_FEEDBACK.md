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

The bounded feedback helper requires a resolved 1/64 notification, explicit initial luminance, appearance, and animation time in [0,1] seconds. It maps the notification through the previously established 1/32 material lattice and rejects material-branch crossings. It does not schedule notifications, sample arbitrary backgrounds, or reproduce interrupted animation merging. The scalar completion criterion is not a reconstruction of SwiftUI's full vector-dependent early-finish policy; the exact normal scalar gate is qualified separately below.

Unresolved: native renderer-side spatial footprint, crop and scale selection, GPU aggregation inputs and scheduling; arbitrary color/geometry/material cases; cross-branch transitions, interrupted retargeting and general vector animation completion. Existing default rendering remains unchanged. No native display-equivalence claim is made.

## Concrete native vector transport (25F80)

The new owned-process causal probes traverse the actual generic spring scale call, the _AnyAnimatableData witness, its VTable, and the DesignLibrary concrete scale implementation at file address 0x24002055c. The retained native instruction bytes identify a Float32 lane at +8, two Float64 lanes at +0x10, and a sparse component representation. The observed scalar scaling narrows the Double multiplier before Float32 multiplication. The five live scale sites supply half step, full step, damping, stiffness and half step. Across two independently mounted light Regular controls, all 50 nonzero Float32 scale words and eight complete early scalar recurrence iterations reproduce bit-for-bit. The existing JavaScript and Rust feedback implementations now have an additional native-derived drift replay. The double pair is zero (including signed zeros) and the sparse region empty in these controls; the later sparse component and norm code is only a static frontier. No generic vector type, branch crossing, final settling or interruption equivalence is claimed. The 52 previous descriptor-word residuals remain unresolved, and the production renderer is unchanged.

See evidence/qualification/native-vector-dispatch/receipt.json and native/verify-native-vector-dispatch.py. The standalone public Float VectorArithmetic probe is independent of the private typed payload; the typed causal join, not the public probe, establishes the active private scalar arithmetic.

## Native scalar completion and spring-state continuation

The next recovery pass retains exact SwiftUICore and DesignLibrary instruction ranges and four independent owned-window Regular light backdrop runs. At 26 native solver invocations, the independent Float32 recurrence reproduces all 60 concrete norm inputs and intermediate squared values bit-exactly; 55 direct norm-return words are present, with the other five covered by the retained sum operands and the subsequent comparisons. Four terminal branches are observed. The Float32 lane is active; the two Double lanes, sparse entries and additional norm are inactive. The debugger perturbs frame cadence, so the observed elapsed arguments, not wall-clock capture times, drive the recurrence.

The normal completion gate first evaluates max(magnitudeSquared(velocity), magnitudeSquared(acceleration)) <= 0.0036. On that branch the original delta is scaled by the Float32-narrowed 0.01 factor, the residual is computed using Float32 subtraction, and both norms square in Float32 before conversion to Double. A nonpositive tolerance finishes; otherwise equality is accepted as well as a smaller residual. The Rust and JavaScript production bounded feedback evaluators now implement this exact explicit scalar decision, replacing the former Double square and strict comparison. An independent ARM C reference retains 4,102 boundary controls, including exact residual equality. This proof is limited to resolved finite Float32 scalar state, inactive additional components and no early-finish override; AnimationContext.shouldFinishEarly remains a separate unresolved path. The prior 52 face-descriptor word residuals are not waived.

Two owned public glass geometry retarget traces retain 52 completed merge-store sequences: last time, start time and blend start receive the merge time, and the response delta is previous response minus new response. Two actual blend input/output pairs exactly follow response + delta * (1 - smoothstep(clamp((time - blendStart)/blendDuration, 0, 1))). Forty stiffness observations reproduce the native response-to-stiffness operation and exact upper cap word 0x40e5f8ffffffffff (44999.99999999999). Resolved coefficient arithmetic is shared internally by the existing Rust and JavaScript default spring paths. Native gap recovery for a lapse greater than one second resets the integrated clock to elapsed minus 1/60, as already implemented by the low-level spring. The private animation-context early-finish delegate, full generic vector initialization and retarget state, actual animation/transaction producers and uninterrupted display scheduling are not closed.

Evidence: evidence/qualification/native-spring-state/receipt.json. Reproduce the independent numerical receipt with native/verify-native-spring-state.py; the retained C reference can be compiled on target with clang -O2 -ffp-contract=off. Production CPU-derived optical operands remain inputs to the existing independent GPU renderer; no WGSL animation or optical shader change is claimed.

### Caller-resolved FluidSpring context

The Rust and JavaScript implementations now share their respective integration kernels with the default backdrop spring path. The resolved API admits finite scalar32, scalar64 and nested four-lane pair64 state, with explicit response, damping fraction, blend duration, target displacement and elapsed time. It advances on native 1/300-second ticks (half-step 1/600); gaps greater than one second restart integration at elapsed minus 1/60. The coefficient sample is taken at the requested time, and the vector norm is rounded/grouped according to the native vector domain. Normal settling and sticky logical completion are distinct. The retarget entrypoint admits all three vector domains, with direct spring-to-spring merge qualification; it is not an automatic interruption producer. Nonfinite intermediate states or norms are rejected. No shader or resolution-dependent sampling changes are introduced.

Native receipt: evidence/qualification/native-spring-batch/receipt.json. The deterministic direct SwiftUI batch and independent replay qualify the precise finite resolved scope, not all private DesignLibrary material vectors.


### Extended resolved spring domains

The additional 432 native contexts qualify 864 Float32 and four-lane Float64 spring merges, including off-frame and repeated interruptions, with 5,509 exact position/velocity and completion samples. Together with the previous 198 Float64 scalar merges, all three admitted vector domains now support retargeting.

For a previous non-fluid animation, resolvedSpringFromSample / resolved_spring_from_sample accepts its independently evaluated position (or its target on nil), elapsed time and logical-completion flag. Momentum and response blend offset start at zero. The 810-context direct native batch verifies 5,712 samples across all three vector domains, six previous animation configurations, three spring responses and fresh/on-frame/off-frame contexts. The previous evaluator is still the caller's responsibility. 960 native shouldMerge observations separately distinguish the two tested fluid constructors, which accept merges, from the six tested non-fluid configurations, which reject them.

resolvedSpringParameters / resolved_spring_parameters translates explicit duration/bounce and interactive duration/extraBounce into native response, damping fraction and blend duration. For interactive spring the effective bounce adds 0.15; nonnegative bounce saturates at 1, negative bounce above -1 uses reciprocal of 1+bounce; values at or below -1 yield native infinite damping and are rejected. Direct native field replay covers 1,368 parameter triples (1,224 finite and 144 rejected). This is public constructor conversion, not automatic private material animation selection.


### Resolved cubic timing and integrated spring handoff

The public cubic UnitCurve and timing animation now have independent resolved Rust and JavaScript evaluators. The native cubic output and ordinary slope are quantized in increments of 2^-20. The value quantization's exact ARM multiplication / ties-away rounding / multiplication sequence is retained. The eight-iteration Newton and bisection numerical reconstruction is bounded to native public observations (5,852 discovery and 19,980 independently randomized held-out curve samples); the internal root helper body is not qualified. Both value and all 25,813 finite slope words replay exactly, and 19 singular infinite slopes are represented by an absent finite slope.

The timing animation has an inclusive duration endpoint, returns nil at zero duration or after duration, and has no animation velocity or fresh logical completion latch. Its position multiplies the quantized progress by each resolved vector lane using the lane's precision. This reproduces 13,870 native samples in both scalar domains. Replaying the previous timing position from the recovered cubic evaluator and feeding it into the fluid spring reproduces all 675 retained native handoff contexts and 4,758 subsequent samples in the scalar and nested pair domains. Those joined samples reuse the previous cross-family batch, not new independent native acquisitions. The automatic timing/transaction producer, circular curves, interpolating springs, wrappers and early-finish delegation remain unresolved.

### Resolved circular timing and interpolating springs

The circular UnitCurve branches use the native square-root arithmetic directly, without the cubic quantization grid. The three admitted circular families reproduce 6,201 direct native curve values and derivative observations, including singular endpoints. Circular timing animation has a derivative-based velocity rather than the cubic animation's absent velocity. The scalar64 specialization divides the target by duration; scalar32 and nested pair64 scale by the reciprocal and then by the derivative, using the lane precision. There are 363 direct timing samples across these three domains, including 40 with singular native animation velocity. A singular derivative or velocity is represented as absent, rather than allowing a nonfinite vector into the runtime.

The resolved interpolating spring is distinct from FluidSpring's fixed-step solver. Its analytic factor uses the mass-adjusted oscillation frequency and clamps damping ratio at critical damping. The logical-completion threshold instead uses stiffness alone, 2*pi/sqrt(stiffness), and is sticky once a nonterminal sample reaches it. Undamped springs have no finite settling time; the recovered underdamped terminal envelope uses a logarithm and the critical terminal search uses 0.1-second steps, with the later peak considered. The retained native discovery and held-out runs contain 768 contexts and 15,360 samples (8,556 nonterminal). Scalar32 positions replay exactly; Float64 positions and pair lanes have a 2e-12 absolute/relative numerical bound to accommodate host transcendental differences. 1,536 target-magnitude-repeated terminal observations and 4,608 logical-boundary checks are retained. Six distinct underdamped native terminal words differ from the reconstruction by one ULP on the target, so the finite implementation rejects the conservative 16-epsilon vicinity of its underdamped settling threshold. The critical search is bounded. Neither unrestricted terminal proof nor automatic animation selection is claimed.

The earlier 135 native interpolating-to-fluid contexts now replay without the native captured initial position: 954 subsequent samples pass the scalar32 exact and Float64 bounded checks. Together with the 675 cubic-to-fluid contexts, all six earlier tested non-fluid predecessor configurations have independently evaluated positions. This reuses the earlier cross-family native evidence; it is not a new native acquisition.
