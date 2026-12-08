# macOS 26.5 SDK public interface coverage

The portable API implements counterparts for the Liquid Glass-specific SwiftUI and AppKit declarations, not the entire SwiftUI/AppKit view framework. Host rendering, accessibility, focus, platform color resolution, layout and event dispatch remain the host's responsibility. Native dynamic and compositor equivalence are not claimed.

| SDK interface | JavaScript | Rust |
|---|---|---|
| Glass.regular / clear / identity, equality, tint(optional), interactive | Glass | public::Glass |
| View.glassEffect, default shape and supplied Shape | glassEffect / defaultGlassEffect / prepared Bezier path | Effect / default_shape / with_vector |
| DefaultGlassEffectShape sizing | DefaultGlassEffectShape.sizeThatFits | default_glass_shape_size |
| GlassEffectID optional identity | glassEffectID, null, primitive or symbol key | with_identity / without_identity / anonymous |
| GlassEffectUnion optional key and separate namespace | glassEffectUnion | with_union / with_union_namespace |
| GlassEffectTransition three values | GlassEffectTransition / glassEffectTransition | Transition / transition_effect |
| GlassEffectContainer spacing, grouping and compositing | GlassEffectContainer / renderContainer | EffectContainer::render |
| GlassButtonStyle and explicit Glass overload | glassButtonStyle | glass_button_style / glass_button_style_for |
| GlassProminentButtonStyle | glassProminentButtonStyle | glass_prominent_button_style |
| NSGlassEffectView style, corner radius, tint, content | glassEffectView (host content reference) | glass_effect_view (host owns content) |
| NSGlassEffectContainerView spacing and content | GlassEffectContainerView | EffectContainer (host owns content) |

Native 26.5 SDK controls: Circle in 120x40 is centered with 40x40 bounds; in 40x120, it is centered with 40x40 bounds. DefaultGlassEffectShape has role fill and fixed layout direction, and an unspecified proposed dimension defaults to 10 points. No native merge or transition timing law follows from these public controls. Matched vector transitions interpolate corresponding original controls; arbitrary topology changes, intersecting contours and general SwiftUI Shape implementations need a host-provided resolved path or transition. Rust identities are host-encoded strings; JS keys also support finite numbers, booleans, bigints and symbols.

Container composition evaluates logical fields at actual final subsamples, composites in group order, then integrates the final pixels. The portable grouping and ordering policy is explicit and not a recovered native compositor.

## External window input boundary

Unrelated OS-window geometry, stacking, occlusion and cast-shadow acquisition are not required input providers. Host-supplied shadowed backdrop content, page-owned and simulated window shadows, optical response and active/inactive material behavior remain in scope. See [Native environment](NATIVE_ENVIRONMENT.md) and the explicit input-provider scope record. No additional public API or browser permission is introduced.

## Explicit host-resolved native face bindings

The portable static untinted Regular surface supports an optional
`nativeFaceBinding` argument to `glassEffect`: exactly 24 bytes encoded
as 48 lowercase hexadecimal characters, representing three native
little-endian half4 face rows. Rust exposes
`Glass::surface_with_native_face_binding`, taking three arrays of four
u16 words. Both presentation and static AIR-background projections can
consume the same decoded rows. Identity, Clear, tint, interaction and
nonfinite half coefficients are rejected for this extension.

The host owns the matrix's validity for the geometry and backdrop state,
including selection and timing. This is an explicit portable extension,
not an implementation of Apple's unrestricted adaptive feedback law.
The explicit binding itself does not infer selection. The separate finite
automatic selector is documented in AUTOMATIC_MATERIAL.md. Rebased and identity/union
descriptors retain the supplied binding; unequal bindings cannot merge
or participate in a matched-geometry transition. The actual native
matrix joins are retained in evidence/qualification/adaptive-face-binding.
The finite A/B controls in evidence/optimization/native-face-binding
verify exact default-route output and explicit row transport, not
native compositor equivalence.

The explicit constructor `nativeFaceMatrix({white,black,saturation,premultipliedFill})`
returns the 20 float32 affine matrix lanes and a 48-character
`nativeFaceBinding` suitable for `glassEffect`. Rust provides
`public::native_face_matrix` and `public::native_face_words`. Endpoints
and premultiplied fill are finite unit values, and saturation is in
[0,2]. The constructor uses target-observed YCC transforms and
row-specific fused arithmetic. The two independently implemented
constructors reproduce 2,400 native CPU words across four process traces.
All 27 retained adaptive half-row bindings match. Native scalar
selection and the backdrop feedback mechanism are still not established
for the entire public state space.

The independently importable `./native-affine` entry point exports
`nativeAffineMatrix(white, black, saturation)`, returning the unfilled
20-lane resolved affine matrix. The main constructor uses the same
sparse operator before premultiplied fill composition. Its bounded
input contract is unchanged. This is a CPU subcomponent, not a native
automatic material selector. The exact generic-constructor comparison
is retained in the automated sparse-affine test.

Rust also exposes `public::native_affine_matrix(white, black, saturation)`.
The filled constructor uses the same sparse fused lane order as the
independent JavaScript implementation. The prior generic Rust matrix
composition remains an exact regression reference, with 107,260
deterministic controls and 2,145,200 identical binary32 words. The
explicit constructor does not infer any adaptive material parameters.

The optional `nativeRegularCapsuleLatticeBinding(level, scheme)` and
Rust `public::native_regular_capsule_lattice_binding(level, scheme)`
produce resolved face bindings for the finite native 320x64 static
untinted Regular capsule with a uniform grayscale lattice backdrop.
The caller explicitly supplies an integer level 0..32 and appearance.
Use the returned binding with the existing explicit binding surface
API. All 66 lattice controls reproduce their native filter-derived
packed half rows. This is not a general adaptive producer. The finite automatic selection
of measured lattice and off-grid controls is described in AUTOMATIC_MATERIAL.md.

`nativeLumaNotification(value)` and Rust `public::native_luma_notification`
reproduce the recovered native notification quantizer for a supplied
unit luminance scalar. `nativeRegularCapsuleNotificationBinding`
and Rust `public::native_regular_capsule_notification_binding`
accept a supplied 1/64 notification and appearance, returning the
bounded settled Regular capsule binding. Eight native joined controls
include off-grid grayscale and primary colors. These helpers do not
reduce arbitrary backdrop pixels or assert native adaptive timing.

## Rust effect descriptor binding parity

`Effect::with_native_face_binding(Some(words))` now carries explicit resolved native half rows through the same high-level descriptor lifecycle as JavaScript `nativeFaceBinding`. Pass `None` to clear the binding. The setter validates the existing static untinted Regular domain. Equal bindings can group and participate in matched transitions; differing bindings cannot merge or interpolate. Rebased containers retain the binding. This uses the existing measured material operands without guessing a native automatic selector.

## Recovered optical frame access

Both implementations expose the explicit no-bleed AIR frame route: JavaScript `renderAirFrame` and Rust `Effect::render_air_frame`. The latter uses `air_optics::MipSource` and `Uniforms`, original descriptor geometry (including prepared vector paths), a logical capture rectangle and a supplied shadow offset. It does not silently replace supplied native operands with presentation approximations. All final samples are evaluated directly; exterior shadow and premultiplied working-space output are preserved.

The recovered appearance operators in NATIVE_APPEARANCE.md provide explicit numerical tint, vibrancy, button layer and key/fill highlight operations in both backends. The host provides coverage, working-space sampled and destination colors, resolved clamp policy and layer ordering; no native private parameter producer is inferred. `nativeRegularCapsuleEffect` and Rust `Effect::with_resolved_native_luma` connect the resolved native notification to the measured capsule boundary and select the no-authored-rim AIR background path. Refresh the binding when geometry or native feedback changes.
## Window activation supplement

General inactive-window Regular/Clear backgrounds, explicit captured active/inactive bindings, host-driven commit transitions and optional continuous appearance mixing are available in both backends. The native endpoint evidence, all portable assumptions and the parity/release checks are documented in [INACTIVE_WINDOW.md](INACTIVE_WINDOW.md). The original APIs and prior release gates remain intact.

## Native controls

See [Native controls](NATIVE_CONTROLS.md) for the additive control API, observed interactions, host-resolved masks and evidence boundaries.


### Static GlassEffectContainer qualification

SwiftUI-style containers default to spacing 8; the AppKit-shaped container view
retains spacing 0. `groups()` retains the legacy proximity query, while
`batches()` exposes the actual rendering plan. Eligible static untinted
presentation effects with equal material share a batch independently of
distance, spacing, or differing union keys. Within that batch, equal explicit
union identifiers and namespaces produce one bounding shape using the first
member's original shape parameters; Circle is centered and inscribed in the
combined bounds. Regular and Clear remain distinct batches.

The minimum short dimension of the realized elements determines inner
refraction. The maximum determines the observed outer-refraction, blur,
bleed, and shadow operands. `nativeContainerFilterScalars(style, min, max, scheme)`
and Rust `native_container_filter_scalars(style, scheme, min, max)` expose the
18 on-screen CAFilter scalar relations, including separate light/dark opacity
curves. The presentation renderer uses minimum-size inner refraction and
the maximum-size carrier's existing portable projected optical material.
Raw on-screen blur is not assumed to be the selected offscreen Surface blur
word; the remaining raw operands are not a claim of a fully native compositor.

The static qualification excludes tinted, interactive, custom-path and
explicit material-override cases from native batching; they retain the
legacy rendering plan in this original static qualification. Later evidence below
recovers the angular SDF merger; native scene-order/scale and animated
topology/compositor behavior remain open. No output-resolution
dependent geometry or intermediate raster is introduced.

Evidence: `evidence/qualification/native-container/`, seven compressed raw
captures, five Swift probe sources, and a compact Rust replay corpus. The
replays qualify 1,315 of 1,657 graph observations, including standalone size
controls, 1,657 batches and 29,826 scalar comparisons per implementation.


### Shared backdrop and explicit AIR union rendering

The follow-up mounted three-element probe (264 observations in light and dark)
establishes that distinct tint values, explicit transparent tint, and interactive
flags do not split the underlying native backdrop. The batch key on the
qualified geometry is style and appearance, not full Glass value equality.
An explicit union within that batch uses the first member's shape **and** tint
descriptor, even if the other members differ. Separate nonempty Regular and
Clear batches retain order of first appearance. Native identity-only empty
placeholders are omitted from the optical output.

`backdropBatches()` / `backdrop_batches()` expose this plan;
`batches()` retains portable presentation sub-batches for incompatible tint
or interaction states after explicit union collapse. The follow-up replay
checks 312 nonempty backdrops, 528 SDF element geometries, 112 tint gradient
layers (counts only), and 5,616 raw filter scalar comparisons per implementation.
Custom vector paths and explicit context/projection/binding overrides remain
outside this mounted topology qualification.

`resolveContainerBatchFilter(group, template, inputs)` /
`native_filter::resolve_container_batch` projects measured geometry operands
onto the explicit LPH binding, for short dimensions in 8–200 points. It
recomputes inner, outer, bleed, shadow envelopes, terminal blur ramp,
observed opacity, and selected blur words through the existing resolver.
The first four blur distances/weights map to the LPH ramp; no fifth distance
lane is invented. The current template and host inputs remain authoritative
for unresolved shadow coverage scale, adaptive color matrices, selected
Surface scale, capture coordinates, auxiliary scale outside the retained
route, EDR and context. This is a projected binding, not a direct native ABI
capture for the container.

`renderResolvedContainerBatchFrame(group, spacing, source, template, inputs,
viewport, options)` / `Binding::render_container_batch` evaluate a whole
backdrop through the recovered continuous AIR background operator, including
outer refraction, bleed, and offset shadow. `renderAirUnionFrame` /
`render_air_union_frame` also accept a caller-resolved uniform state directly.
Geometry is evaluated at final logical subsamples, not rasterized to an
intermediate field. All source and shadow-offset precision checks are applied
to every member. Independent Rust and JS replay the same generated 272-byte
projected binding and 512-channel portable frame; those fixtures are not
native framebuffer measurements.

The native angular merger is recovered in the subsequent section; animated
topology/appearance and exact host scale producers remain unresolved, and the separate native tint gradient and
interactive highlight compositor is not reproduced by this backdrop-only
route. Default presentation still uses the portable appearance projection.
The original static corpus remains unchanged; new raw evidence and probe
are retained in `evidence/qualification/native-container-shared/`.


### Native static container tint appearance

The mounted follow-up preserves 708 observations across eight captures.
The 144 mask observations establish that each distinct tint gradient
retains every collapsed backdrop element, hiding members of the other
tints. A white destination-in fill clips the combined tint layers to the
shared silhouette. Explicit unions retain the first member's tint.
The continuous gradient uses white/white/transparent alpha stops at
signed distances -1, 0 and 10 points, premultiplied interpolation, and
the measured float32 cubic controls (0.60938, 0.00663), (0.47124, 0.99115).
The x coordinate is inverted rather than treating the Bezier parameter
as the distance fraction. Native tint layer order varies across mounted
configuration history; the portable order is deterministic first appearance.

`nativeContainerAppearancePlan` and Rust `container_appearance_plan`
expose tint membership and captured matrices for explicit sRGB red and blue.
The latter are **not** SwiftUI dynamic system Color.red/blue. Forty-six
qualified hue/alpha observations (920 float32 words) cover Regular and Clear,
both appearances and six opacity values. Two initial all-zero matrix
observations are retained but excluded from hue invariance. Other hues
return an unresolved matrix; no interpolation of unknown native colors
is claimed. The JS plan also exposes the retained static key/fill
highlight descriptors (white, 1 point height, half strength, 0.7 curvature,
angles -pi/4 and 3pi/4, pi/2 spreads). Highlight execution remains unresolved.

`renderResolvedContainerBatchFrame` and `renderAirUnionFrame` accept
`tintProjection:true`; the corresponding Rust routes are
`Binding::render_container_batch_with_tint` and
`render_air_union_with_tint`. This optional path applies the measured
visibility/gradient and hue matrices to the resolved backdrop at each
final logical subsample; the native RGB color-space and backdrop-aware
compositor is **not** identified. It explicitly uses a portable
straight-color affine interpolation preserving alpha. Unknown hue matrices
reject the opt-in request. The existing background-only default is unchanged.
The tint-frame fixture is generated cross-backend parity, not a native
framebuffer capture. No intermediate mask raster or output-dependent
geometry has been introduced.

The 25F80 QuartzCore AIR extraction also identifies the native
`sdf_gen_field` nearest-seed distance/alpha correction and
`sdf_gen_gradients` centered-difference reconstruction. Source module
hashes and a reproducible local extractor are retained. These stages
consume intermediate textures; their presence does not identify the
upstream smoothness-to-boundary selection, and copying them into the
portable geometry would violate resolution independence. The separate analytic SDF union operation is recovered below. Animated topology,
native highlight composition and unrestricted hue/color adaptation
are not qualified.

### Native angular SDF union

The directly executed QuartzCore software blend on 25F80 takes a
normal-dependent width, k = spacing * clamp((1 - dot(nA,nB))/2, 0, 1),
and h = clamp(0.5 + 0.5*(dA-dB)/k, 0, 1).
The resulting distance is mix(dA,dB,h) - k*h*(1-h);
the resulting normal is mix(nA,nB,h), **without normalization**.
Three extracted native fixed-fragment AIR variants independently confirm
this real-arithmetic equation, with different finite transport precision.
The textured glass-background shaders forward the raw normal to the
optical displacement matrix, so the portable renderer no longer normalizes
it between union pairs or at the final backdrop.

The public `nativeSDFUnionPair` / Rust `native_sdf_union_pair` expose the
continuous pair law. All existing union, container, resolved AIR and
tint-mask routes use it. Fold order remains host order, not a claim of
the native internal spatial grouping/order. Spacing remains a logical
point parameter; exact unrestricted native internal scale conversion is
not inferred. The zero-width limit uses hard minimum and first-member
tie selection, with no undefined arithmetic. Native packed execution
and continuous arithmetic are deliberately separate contracts.

The owned direct software routine probe yielded 68,607 cases;
67,704 defined cases match all 203,112 packed components exactly.
The 903 zero-width zero-numerator cases remain in the corpus but are
excluded from defined arithmetic replay. The retained corpus, source,
offset-relative disassembly, exact local AIR extraction receipts and
replay script are in `evidence/qualification/native-container-union/`.
The new portable backdrop/tint frame fixtures supersede the previous
portable merger fixtures without changing original captured evidence.
No native framebuffer equivalence is claimed. Native animated topology,
highlight composition, and final GPU dispatch qualification remain open.

### Mounted transition refinement (25F80)

For a static, untinted Regular or Clear rounded rectangle, materialization
expands each axis by min(8 pt, 10% of that axis) times the remaining geometry
phase, preserving the original corner radius. Optical lengths and opacities
use the instantaneous expanded dimensions and the independent optical phase.
The measured blur opacity knots are p, b, b, 2b, 2b, where b=p(0.2+0.3p).
The coincident terminal blur interval is evaluated as a limiting step. Content
blur radius is 10(1-g); foreground aberration amount, angle, refraction height,
offset and edge opacity are -5(1-p), pi/2(1-p), 16(1-p), -3.3(1-p), 1-p.
These foreground/content operands are exposed, not a complete native content
compositor.

`nativeMaterializationPose(surface,p,g=p)` / Rust
`native_materialization_phases` expose the separate phases. The explicit
`resolveMaterializationFilter` / `resolve_materialization_phases` projects
measured scalars onto a host-resolved LPH binding. The host retains control
of color matrices, source and Context. Zero opacity does not require a
binding. Phase progress is not wall time: repeated insertion captured
different geometry and optical phases even with a linear host transaction.
Unsupported shapes, material transitions and tint/interaction changes retain
the existing portable paths. No native clock or scheduling is claimed.

`glassEffectPresence` / `transition_presence` distinguish insertion and
removal from stable matched layout: unmatched matchedGeometry falls back to
materialization; identity commits immediately. Stable same-view layout
interpolates rect and corner radius in the host-supplied phase regardless of
the presence-transition choice. The existing matched-layout API is used for
that case. In mounted conditional replacement with the same ID, only endpoint
geometry was exposed; a generalized matched replacement morph is not
established. A moving two-element stable container retains a shared batch and
reselects min/max optical dimensions each phase. Native half-point layout
snapping is not reproduced in the continuous renderer.

See evidence/qualification/native-transition-control-closure: 1,336 active/key
window observations, including 496 materialization, 256 stable geometry and
120 control-size detailed replays, with raw captures and seven probe sources.


## Resolved native blur state

`glassEffect({rect,glass,blurContext:{readbackAffine:[a,b,c,d],preMipmapScale,surfaceFlags}})` and Rust `Effect::with_resolved_blur(ResolvedBlurContext)` consume the explicit effective layer affine and actual pre-mipmap cache/flag state. These alter the continuous blur footprint, not the geometry or output-density policy. The host must refresh resolved state rather than assume that a requested affine is already active. The earlier helper-based context remains supported unchanged. See [BLUR_HELPER.md](BLUR_HELPER.md) for the finite native evidence and unresolved boundaries.

## Declaration-by-declaration SDK audit

The [macOS 26.5 public SDK audit](PUBLIC_SDK_AUDIT.md) supersedes the
initial inventory's coverage summary. It includes the companion shape
members, both SwiftUI toolbar visibility modifiers and spacer sizing,
AppKit glass bezel and prominent toolbar-item properties, native
AppKit defaults, and a separately identified newer documented
interaction option. The public descriptor contract remains bounded to
the target SDK and host responsibilities; the remaining private native
behavior and compositor gaps are not eliminated by API coverage.

### Resolved native spring state

JavaScript exports resolvedSpringZero, resolvedSpringAdvance and resolvedSpringRetarget from the root and optics bindings entrypoints. Rust exposes resolved_spring_zero, resolved_spring_advance and resolved_spring_retarget through optics::bindings, with the corresponding ResolvedSpringKind, ResolvedSpringParameters and ResolvedSpringState types. State contains position, velocity, acceleration, internal time, start, blend delta, normal finished and sticky logical-completion flags. The scalar32 and scalar64 kinds have one lane; pair64 has four lanes. The caller provides target displacement and animation time. All three admitted vector domains support qualified spring-to-spring retargets. Other vector kinds remain unsupported. Fresh zero state and fixed-step advancement are independent of raster resolution. No automatic transaction or private vector production is promised.

The same entrypoints export resolvedSpringFromSample and resolvedSpringParameters (Rust: resolved_spring_from_sample and resolved_spring_parameters). The first initializes a fluid spring from an explicitly sampled non-fluid position and logical-completion flag; the second maps explicit duration/bounce or interactive extraBounce to finite native parameters. Neither selects an automatic transaction or evaluates the prior non-fluid animation.


The optics bindings and root exports now include resolvedCubicCurve and resolvedCubicAnimation (Rust: resolved_cubic_curve and resolved_cubic_animation). Controls are four finite numbers [x1,y1,x2,y2] with x in [0,1] and y in [-4,4]; the native root solver is a bounded numerical reconstruction, not unrestricted instruction proof. UnitCurve velocity is absent for nonfinite slope. Timing animation position is optional, returns no animation velocity, and uses an inclusive duration endpoint. The finite resolved output can feed resolvedSpringFromSample without a captured previous cubic position. The interface does not choose a curve automatically.

The root and optics bindings expose resolvedCircularCurve, resolvedCircularAnimation and resolvedInterpolatingSpring (Rust: resolved_circular_curve, resolved_circular_animation and resolved_interpolating_spring). Circular kind is in, out or inOut; direct curve progress is in [0,1]. Circular animations use explicit duration/target/elapsed and return a finite velocity vector or null with velocitySingular=true. They return nil position only at zero duration or after duration. The analytic spring accepts explicit mass [0.125,4], stiffness [1,500], finite nonnegative damping, relative initialVelocity [-6,6], and finite elapsed [0,1e6]; the optional prior logical-completion flag maintains the native sticky latch. The result includes a nullable settlingTime (null for undamped), optional position, and no animation velocity. The analytic finite Float64 evaluation and terminal search are bounded numerical reconstructions; an underdamped boundary guard rejects ambiguous samples rather than inventing terminal equivalence. These APIs do not automatically select native transaction parameters or private material vectors.

The root and optics bindings expose resolvedAnimationClock, resolvedAnimationClockComplete, resolvedRepeatZero, resolvedRepeatClock, resolvedRepeatAdvance and resolvedAnimationTransaction, with corresponding independent snake_case Rust functions. Clock input is an explicit finite list of 1–64 delay/speed/logical wrappers in construction order; its result supplies child time, the preceding logical flag and the optional post-child override. The caller evaluates the child then applies resolvedAnimationClockComplete. Repeat uses a fresh state, a fixed count (null/None for forever) and autoreverse option for that context, plus a separately evaluated finite child position or nil and its logical flag. Use resolvedRepeatClock before each monotonically sampled elapsed time, and reset the child state when resetChild/reset_child is true. A finished repeat cannot be reused. The transaction operation is a pure ordered reducer over a string animation identity or nil and disablesAnimations, applying implicit (changed value), explicit or disable operations. It does not discover the native transaction or automatically select an animation.

The root and optics bindings expose resolvedMaterialSparseCombine, resolvedMaterialSparseScale, resolvedMaterialNorm, resolvedMaterialHDRCombine, resolvedMaterialHDRScale and resolvedMaterialHDRNorm, with corresponding snake_case Rust functions. Sparse entries are unique nonnegative safe-integer opaque equality labels and nonzero finite binary64 coefficients (up to 4096 entries). Output is sorted by label for interchange only. Scale rejects zero factors and zero/nonfinite results rather than assuming native clearing/underflow behavior. Mixed norm requires an exactly representable finite Float32 scalar, two Float64 pair lanes, active sparse coefficients in caller-supplied native slot order, and a nonnegative finite extra norm. HDR operands are five finite Float32 lanes, the last being non-arithmetic metadata; HDR norm accepts the ordered active color components and can supply the extra norm to the mixed join. Differing metadata selection is instruction-derived, not a live varying-metadata qualification. Explicit caller-resolved operands are required; automatic material/slot production is not inferred.

The root and optics bindings additionally expose resolvedMaterialHDREncode and resolvedMaterialHDRDecode (Rust: resolved_material_hdr_encode and resolved_material_hdr_decode). Encode takes explicit finite Float32 linear RGBA and optional finite Float32 headroom, and returns the five-lane native-derived default signed cube-root LMS payload. Decode accepts that finite payload and returns linearRGBA/linear_rgba and nullable headroom. Arithmetic overflow, including an overflowing inverse alpha reciprocal, is rejected. No implicit gamma conversion, clamping, native color-space selection, or private material-key selection occurs. Forward platform power evaluation is numerically bounded in the retained domain; inverse arithmetic and finite headroom transport are exact in the qualified scope.

The root and optics bindings expose resolvedMaterialStyleKey and resolvedMaterialStyleCombine (Rust: resolved_material_style_key and resolved_material_style_combine). The key projection takes an explicit 49-byte native resolved descriptor (98 hex digits in JS, fixed byte array in Rust). It supports observed Regular/Clear payloadless base cases and zero subvariant, rejects out-of-domain raw enum fields and ignores native padding. It returns a 31-byte canonical field identity (62 lowercase hex digits in JS, fixed byte array in Rust), not a native hash. Combine takes unique canonical keys with nonzero finite binary64 coefficients, performs exact finite add/subtract with zero cancellation, and returns lexicographically ordered keys, not native slot order. Other structurally valid combinations are not live-qualified; no automatic native style-key generation or optical mixing is inferred.

The root and optics bindings expose resolvedMaterialFocusEncode and resolvedMaterialFocusDecode (Rust: resolved_material_focus_encode and resolved_material_focus_decode), accepting two finite binary64 coordinates or encoded lanes. Encoding multiplies by 128 and rejects overflow; decoding divides by 128. The recovered public UnitPoint spring trajectory can be composed using the existing resolved pair64 solver with two zero lanes in the isolated two-coordinate case. Do not use that isolated solver's completion decision as a substitute for the combined private material animation norm or infer native event-derived focus coordinates.

The root and optics bindings additionally expose resolvedMaterialColor and resolvedMaterialLinearP3 (Rust: resolved_material_color, resolved_material_linear_p3 and ResolvedMaterialColorSpace). The former accepts an explicit space ("linear", "srgb", or "p3"), finite Float32 RGBA, an optional sequence of finite Float32 opacity factors, and a caller-resolved final nullable headroom. It returns resolved linear RGBA and headroom for explicit downstream HDR encoding. The latter takes three already-linear P3 Float32 channels and returns three extended linear sRGB channels using the observed native matrix/order. Extended values are not clamped; overflow and invalid operands are rejected. The corrected signed reciprocal and separate rounded affine sRGB transfer, sparse P3 signed-zero order, opacity and HDR chain match the named target powf controls. Host-library power differences and arbitrary native selection remain bounded, not universally bit-exact. See [NATIVE_ENVIRONMENT.md](NATIVE_ENVIRONMENT.md) for the exact integer reference and conditional cancellation-safe intervals. No system palette, automatic environment selection or private optical parameter generation is implied.

### Explicit mounted native display scale

The root and optics/blur bindings expose nativeMountedFilterScalars(style, rect, displayScale) (Rust native_mounted_filter_scalars). The supplied positive-origin logical rect and native environment display scale determine two independently rounded edge positions per axis. The snapped extent is their difference divided by display scale, narrowed to Float32. The returned snapped size feeds the existing inactive public inner, bleed, shadow and blur scalar equations; refraction distances are -1 and 1/displayScale-1 in binary64. This is explicit native environment state, not browser devicePixelRatio, viewport zoom, source texture resolution, or a new default optical approximation. The function rejects invalid or exhausted coordinates and empty snapped extents. Only inactive mounted Regular/Clear observations qualify this producer; no active branch, native private uniform packing, or actual GPU crop is inferred.

### Explicit mounted native shape and affine state

The root and geometry/field bindings expose nativeMountedShapeBounds, nativeMountedShapeElement, nativeMountedAffine, nativeObservedSdfContentImage and nativeMountedTransformedShapeBounds, with independent snake_case Rust counterparts and typed mounted-state results. These are explicit inactive Regular/Clear model-layer producers, not a replacement for continuous renderer geometry. Supported shape identities are rectangle, capsule, circle, continuous and circular rounded rectangle, uneven rounded rectangle and the sampled simple triangle. Resolved bounds-backed extents retain binary64 precision; contents-backed rect lanes narrow to Float32. The circle fits the centered minimum extent. For an actual resolved backdrop rect, bounds-backed element size and position follow that rect; radius is zero, half the minimum extent, or the requested radius limited to half the minimum extent. Content-backed integer edges expand outward by eight points on each side, with distance range from negative innerHeight to eight. Its sampled image metadata is 2x padded extent, tightly packed 32 bits per pixel, 10 bits per component, alphaInfo 6, sRGB. This is an observed content image contract, not backdrop capture allocation or a raster-cache policy.

The affine function consumes explicit requested affine, actual paired identity-layout origin, snapped width and layout direction. The transformed bounds function consumes the effective wrapper affine and actual display scale, independently projects the local AABB forward and inverse, snaps the local edges, then repeats the forward/inverse projection before shape fitting. It rejects singular or exhausted inputs. Static and transformed analytic bounds retain measured binary64 residuals. Pass 04B resolves the seven prior triangle extent differences by explicit public vertex storage; all 40 retained transformed triangle rects now match exactly. Use the exact read-back rect for the qualified downstream scalar handoff, rather than assuming those predicted bounds are exact. All 663 observed contexts were inactive/non-key. Private SDF descriptor flags, raw radius sentinels, caller operands, arbitrary path handling, GPU draw/resource lineage, active-window optics and native presentation remain unqualified.

### Bounded public Path geometry producer

`nativePublicPath` and `nativePublicOutline` are available at the root
and `geometry/field` entrypoints; Rust exposes
`geometry::field::{native_public_path,native_public_outline,PublicPathShape,PublicPathElement}`.
See [Native public geometry](NATIVE_PUBLIC_GEOMETRY.md) for radius order,
transform conventions, qualified domains and the preserved native collapse
counterexample. These are explicit opt-in original-control producers;
they do not alter existing Glass default geometry or substitute Euclidean
distance for the private optical field.

### Explicit finite public Path commands

`nativePublicPathElements(elements, transform)` and Rust `native_public_path_elements` are additive root and geometry/field interfaces. Element kinds 0/1/2/3/4 mean move/line/quadratic/cubic/close; supply original control points and explicit nonempty closed subpaths. All lanes of each command and the affine are independently compacted only within the observed inclusive 32767 threshold, followed by ordered binary64 fused affine evaluation. This opt-in finite adapter is not a native fill or raster engine. The built-in nativePublicPath models the observed finite collapse; nativePublicOutline bypasses that collapse for continuous geometry. See [Pass 04B](NATIVE_PUBLIC_GEOMETRY_REFINEMENT.md) for exact evidence and residuals.

### Explicit public affine composition

The root and geometry/field interfaces add nativePublicAffineConcat,
nativePublicAffinePoint and nativeMountedAffineChain, with independent
Rust snake_case counterparts and typed chain results. Composition applies
the first transform then the second. Adjacent public modifier groups use
the qualified ordered binary64 arithmetic, with observed exact-zero
rounded determinant discard and staged layout-direction placement.
Do not flatten across clipping or assume all singular descriptions
are equivalent. Use actual native position readback when exact placement
is required: four words retain small residuals. These are explicit
opt-in public producers, not private transform selection or GPU input
inference. See [Pass 05](NATIVE_TRANSFORM_SOURCE.md).

### Resolved container descriptors (opt-in)

The JavaScript GlassEffectContainer.backdropDescriptors(previous?) and Rust
EffectContainer::backdrop_descriptors()/backdrop_descriptors_after() expose
eligible logical style/scheme grouping, ordered collapsed elements, member
identities, first current material owner, bounds and short-dimension extrema.
Prior named elements retain their order and new registrations append in the
admitted domain, while groups follow current traversal. Ambiguous simultaneous
replacement is rejected by default; the caller may explicitly supply the
observed nonanimated remove/append order (JS replacement option or Rust
backdrop_descriptors_after_with_replacement). Anonymous stateful identities
are rejected. These are logical groups, not native layer handles.

nativeResolvedContainerGroup / native_resolved_container_group accepts
caller-resolved group and source generation IDs, ordered realized rectangles,
spacing, and optional independently resolved material profile, size extrema
and phase. Native inactive scalars are also available separately through
nativeInactiveContainerFilterScalars / native_inactive_container_filter_scalars.
nativeResolvedContainerOwnership / native_resolved_container_ownership compares
two explicit snapshots; it does not predict native allocation lifetime.
The default rendering paths are unchanged. See NATIVE_CONTAINER_V1.md for the
bounded evidence domain, 90 material-field residuals and open producer joins.

### Bounded material scalar and blur chain (Pass 15)

The root and optics/blur entrypoints expose nativeMaterialScalars,
nativeAppKitInactiveMaterial, nativeMaterialBlurChain and
nativeBindMaterialBlurWord (Rust snake_case equivalents). The exact
resolved profile, min/max dimension and display scale inputs must be
provided; active fractional display scales are rejected. Fresh inactive
AppKit rectangle standardization is a distinct route, not a mounted
SwiftUI geometry selector. The ordinary blur chain takes explicit integer
helper dimensions, global gate, raw layer scale and renderer reciprocal,
physical/other radius and read-back affine. Alternate pre-mipmap scale
and render affine are separate optional resolved operands. The result
distinguishes Double physical radius, Float32 group words, helper inputs,
capture/pre-mip/selected scales, factor and uniform word bits.
The word binder preserves every other template byte, and rejects invalid
layout size or nonfinite/negative word. See NATIVE_MATERIAL_V1.md for
exact finite qualification and remaining selector/transport limitations.

## Bounded inactive positive tint

See [NATIVE_TINT_V4.md](NATIVE_TINT_V4.md). Ordinary single-effect
rendering can select the qualified static uniform byte interior when
the host explicitly supplies `windowActive:false` (Rust:
`with_window_activity(Some(false))`). Unknown or active state retains
the established projection. Explicit `nativeInactiveUniformTintHalf`
now accepts the qualified broader shapes and finite nonnegative half
source words, not a 1/32 lattice. Separate `nativeInactiveUniformTintBytes`
and `nativeInactiveTintBytes` preserve encoded byte transport.
An optional resolved face on the 128x84 half capsule accepts actual
per-effect animated operands, not an animation endpoint or a clock.

## Versioned LPH binding transport

See [NATIVE_BINDING_V1.md](NATIVE_BINDING_V1.md). The explicit binding API provides lossless typed raw words and opaque padding, a target-locked program table, separately supplied EDR and resolved scalar/affine constructors. It does not automatically infer private render state or replace ordinary rendering. Rust and JavaScript pack/unpack and independent WGSL transport share the same qualified declarations; the half envelope function is a noncontracted instruction reference.

### Resolved temporal spatial frames

The rendering/frame interface exposes `resolvedTemporalZero`, `resolvedTemporalStep`, `resolvedTemporalDispatch`, `resolvedTemporalSpatialStages` and `renderResolvedTemporalFrame` (Rust snake-case equivalents and Effect method). Supply observed elapsed time, explicit animation specs and marked transaction/drain or observed visits, source generations and an explicit finite spatial plan. The returned immutable state carries solver, wrapper, transaction-history and source-generation state. It conservatively recomputes current attachments; it does not infer native automatic selection or reuse. See [Pass 21 strengthening](PASS21_STRENGTHENING.md).

### Resolved mixed spring state (Pass 24)

The root and optics bindings additionally expose resolvedMaterialSpringZero, resolvedMaterialSpringFromSample, resolvedMaterialSpringAdvance and resolvedMaterialSpringRetarget (Rust: ResolvedMaterialSpringState with zero, from_sample, advance and retarget). Pass explicit finite response, damping fraction, blend duration, target displacement, elapsed time and ResolvedMaterialSpringNormOrders. The four norm orders describe separate key universes; their active subsets are reduced in supplied order, not guessed from canonical storage. State carries position, velocity, acceleration, clocks, response delta, logical completion and normal termination. Positive damping, bounded vector extents and finite numeric results are enforced. Non-fluid sample is externally resolved, and new momentum is zero. No automatic private state, native allocation, early-finish override or physical scheduler is inferred. See [PASS24_HANDOFF.md](PASS24_HANDOFF.md).

### Resolved inactive container transfer (Pass 25)

`nativeResolvedContainerTransfer` / Rust `native_resolved_container_transfer` take an unchanged group of ordered rounded-rectangle member rectangles and corner radii, distinct source/target parent/group/source generations and distinct member generations, explicit traversal indices, inactive style/scheme, spacing and the full-precision resolved incoming phase. Return both independently owned branches for interior phase, omitting zero-opacity endpoints. Geometry expands by the measured per-axis law, reselects expanded short-dimension extrema, and multiplies inactive scalar fields by the branch phase; the face and refraction/bleed distances narrow independently. No private identity, automatic transition/clock, tint composition or active-window inference. `resolveNativeContainerTransferBinding` / Rust `resolve_native_container_transfer_binding` take actual four blur alpha inputs and the existing explicit binding/Context/matrix inputs. Return the preserved raw coincident blur ramp and a separate normalized constant-first owned execution binding; no relaxation of general raw decoder guards. See [Pass 25](PASS25_HANDOFF.md).

### Strengthened inactive transitions (Pass 25)

`nativeInactiveContainerMaterialDimensions` selects the smallest short side and the short side of the greatest-area ordered member (first wins exact ties). `nativeInactiveContainerBlurAlphas` produces the independently narrowed Float32 phase/complement alpha vector. Rust exposes corresponding snake_case functions. The original explicit resolved transfer binder remains available; the JS alpha operand is optional, and Rust adds `resolve_native_container_transfer_binding_auto` and `resolve_native_container_morph_binding`. Transfer accepts independently ordered incoming logical members (JS `targetOrder`, Rust `native_resolved_container_transfer_ordered`); outgoing order is the original members list. The resolved transfer uses the corrected area selector, while the explicit resolved group API retains caller-supplied material dimensions.

`nativeResolvedContainerRegistrations` / `native_resolved_container_registrations` reconcile ordered logical registrations per style/parent using view/effect/namespace identities. They do not allocate or equate native generation tokens. `nativeResolvedContainerMorph` / `native_resolved_container_morph` combine the prior unrounded declared-geometry trajectory with the new resolved solver phase, snap both rectangle edges on explicit scale-2 geometry, and bind inactive Regular scalars. Stable registrations, nonnegative coordinates, 7-point radius, explicit owner and element generations, explicit current/previous phase and endpoints are required. Supply priorTarget equal to start and priorPhase zero for a noninterrupted path; the old animation may continue progressing after a retarget. Arbitrary geometry grid, style or topology changes remain unsupported by this bounded reducer. See [strengthening handoff](PASS25_STRENGTHENING.md).

The opt-in owned interaction continuation exposes nativeOwnedHover (ordered rectangular hover callbacks and local point), nativeOwnedPress (serial direct press, disable and observed interruption transitions), and nativeActiveButtonFiniteMatrix (explicit active button foreground half matrix), together with their Rust controls counterparts. These use host-resolved input rather than physical dispatch or automatic native bindings. See [the qualification scope](PASS26_27_HOVER_OPTICS_STRENGTHENING.md).

Pass 28 adds the opt-in nativeWindowMaterialState, requestNativeWindowMaterial, commitNativeWindowMaterial, nativeWindowStateScalars, nativeWindowStateBinding and nativeWindowStateForeground APIs (and Rust window material state methods), exported from root/window components. State facts are host-observed at actual 2x, activity and scheme commit together at an explicit revision, and the captured binding remains limited to 240x48. See [the bounded contract](PASS28_HANDOFF.md).

## Pass 28 appearance strengthening

The opt-in active-window appearance and binding contract is documented in [Pass 28 appearance strengthening](PASS28_APPEARANCE_STRENGTHENING.md). Legacy endpoint and unit-white paths are unchanged.
