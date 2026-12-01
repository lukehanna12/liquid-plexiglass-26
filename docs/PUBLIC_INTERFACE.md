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
legacy rendering plan. Continuous smooth-min blending between independent
elements remains an approximation; exact native SDF merger and animated
topology/compositor behavior are not established. No output-resolution
dependent geometry or intermediate raster is introduced.

Evidence: `evidence/qualification/native-container/`, seven compressed raw
captures, five Swift probe sources, and a compact Rust replay corpus. The
replays qualify 1,315 of 1,657 graph observations, including standalone size
controls, 1,657 batches and 29,826 scalar comparisons per implementation.
