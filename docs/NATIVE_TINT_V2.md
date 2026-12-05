# Pass 16 continuation: inactive positive tint execution and public color handoff

Target: macOS 26.5.1 build 25F80, Apple M2 / G14G. These observations are
owned, non-key, inactive public SwiftUI glass views rendered by public
CARenderer into an explicitly owned RGBA16Float target. They do not attach to
the active system compositor, recover private helpers, or claim native
display equivalence.

## Native witnesses and independently reproduced arithmetic

The initial 32 grids include 16 RGBA16Float and 16 BGRA8 frames; 12 tiles per
grid. The independent 64 held-out RGBA16Float grids use both schemes and
Regular/Clear, encoded sRGB and extendedSRGB target/source cases, public
linear sRGB, sRGB and Display P3 tint inputs, signed and extended colors,
opacity modifiers, tiny/non-dyadic alpha, headroom, absence and transparent
presence. For each held-out graph, public Color.resolveHDR is read in the
mounted environment; exact Float32 tint alpha is the observed matrix lane
18. The other 19 words match the retained neutral scheme matrix. Hidden
vibrancy is independently checked. RGB and headroom do not alter the
inactive matrix in these controls, even when color conversion/HDR payloads
change. This is not an active hue law.

A separate in-place mutation witness uses 24 settled phases, six adjacent
untinted/tinted pairs per phase in the SAME target frame, including changing
backdrop, scheme, style, 128x84 / 128x48 / 320x64 capsule geometry,
opacity modifiers, headroom and interactive descriptor presence. No events
are simulated. Public explicit same-scheme resolution is read after each
phase and joined to actual model matrix words. The first 24-phase attempt
was rejected: CARenderer was attached before initial layout and all pixels
were zero. Source, records and the identical empty byte sequence are retained.
After settling initial layout, all paired centers are opaque and each pair
has exactly equal outside samples. This establishes a positive-opacity
color-to-optical handoff over the already rendered face as it changes; it
does not identify native feedback notifications, exact time of transitions,
or GPU texture identity.

Let H mean IEEE nearest-even binary16 narrowing, with D the actual opaque
pre-tint face RGB half words. Narrow the observed row-major 4x5 Float32
matrix to half; for each RGB row, evaluate the bias first, then fused
multiply-add in **green, red, blue** order, narrowing after each fused sum:

    A = H(public resolved alpha)
    v = H(bias)
    v = H(v + H(Mg) * Dg)
    v = H(v + H(Mr) * Dr)
    v = H(v + H(Mb) * Db)
    S = H(v * A)
    I = H(1 - A)
    result = H(S + I * Di)

The matrix alpha row carries A. The center is fully covered, and the
destination alpha is 1. The qualified face range is [-0.75,1]; output may
exceed 1 in the extended target. Missing and zero-alpha tint are exact
identity, preserving presence in the plan. Bias-first G/R/B was selected
on the discovery Float16 full-alpha controls by testing coefficient
narrowing, accumulator narrowing, order and fused/separate multiply-add;
the fixed arithmetic then matched the independent held-out cases, including
non-dyadic alpha and extended color, without coefficient fitting. It also
matched all 24 changing same-frame phases. The independent Python verifier
extracts exact half words from compressed raw frames and replays the law.

Totals: 96 separate grids, 24 valid paired phases, 1,104 replay cases,
3,312 RGB lanes (576 discovery, 2,304 held-out, 432 paired mutation),
37,440 exact mounted filter matrix words. Counts include nil/zero controls.
Native physical WebGPU replay: 4,416 RGBA words; 3,840 additional composed
public color resolution -> matrix -> half optical output words; 192
synthetic boundary RGBA words for independent portable arithmetic parity.
No tolerance was used. The exact matrix upload itself is not read back from
the native GPU; half packing is an observed-output-supported arithmetic
inference, not direct resource provenance.

## Implemented interface

JavaScript: nativeInactiveTintPlan and nativeInactiveTintHalf accept
host-confirmed inactive style, scheme, exact qualified capsule size, resolved
HDR color (or null), and an explicit opaque half4 face. They select the
native neutral tint matrix and compose automatically, retaining resolved
color metadata. The existing resolvedMaterialColor / resolvedMaterialHDRDecode
outputs join directly. Rust independently exposes inactive_tint_plan /
inactive_tint_half. WebGPU createNativeCompositorEvaluator accepts an
inactiveTint query and independently selects coefficients and computes
exact dyadic half arithmetic. Existing first/second successors, ordinary
active/portable rendering, gradient/coverage helpers and other interfaces
remain unchanged. Shape and inactive confirmation are host responsibilities;
the functions do not infer native state or sample resource identity.

## Remaining discriminators

Native BGRA8 is not simply quantization of the RGBA16Float target. The older
positive byte candidate had 25 retained held-out residuals. The new half
matrix/premultiplication sequence plus separately quantized byte attenuation
reduces those to 9; 11 remain on the independent byte grids. The standalone
owned Metal blend control, including fast/safe half and Float32 alternatives,
is retained separately; it does not identify the native byte compositor.
The previously recovered face matrix and ordered half RGB accumulation with
signed clamp still has 9 of 144 half-word residuals in the initial untinted
RGBA16Float controls, including cancellation-sensitive differences near
zero. Therefore do not automatically synthesize the half face from arbitrary
source colors or enable positive tint on the ordinary byte renderer.
Raw records and exact mismatches remain in the receipt.

Active hue-dependent selection, arbitrary gradient/mask coverage, actual
native pre-tint resource lineage, native feedback notification and temporal
state, custom fill/glow and general style option composition remain
unresolved. Native color RGB/HDR residuals are not tolerated or promoted:
the observed inactive selection uses exact resolved alpha while preserving
RGB/headroom metadata. Existing directed cancellation bounds remain in force.
No authored extension or blocked active-window observation was changed.
