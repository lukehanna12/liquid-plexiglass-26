# Pass 16 — bounded native face and tint graph recovery

Target: macOS 26.5.1 / 25F80, Apple M2 / G14G. Started at LP26
`0189dc3f5c4cb05c3de124577bf92a6c2909efc1` and Oracle
`db696c3a43f0d1284103e4059c1cfe01ef7ca484`. This is a **partial
handoff, not closure** of the five assigned primary operations.

## Independent owned observations

The fresh non-key, inactive public SwiftUI mounted probe uses the retained
public graph reader, no denied helper inspection or new active-window
analysis. It records 72 discovery and 32 fresh-process held-out models:
both styles and schemes, nil/zero/positive alpha, saturated red/green/blue/
yellow/cyan/magenta, neutral and mixed colors, extended signed linear RGB,
encoded sRGB, other uniform backdrops, 64-point versus 84-point height,
and the interactive descriptor without executing events. The records
explicitly report inactive and non-key. They distinguish tint presence from
opacity and do not establish unrestricted public Color resolution.

All 4,000 captured matrix words (96 tint and 104 vibrancy matrices)
match the previously retained inactive static words, with only tint
lane 18 replaced by the exact Float32 public alpha. The 72 matched
discovery models have invariant complete glassBackground filter
operands within each style/scheme. Absent tint has 13 layers/2 filters;
present tint, including zero opacity, has 20 layers/3 filters.
The tint CASDFGradientEffect owns the backdrop-aware matrix, null
clamp and preserve-hue setting, opaque/opaque/transparent white
premultiplied colors, distances [-1,0,10], linear then the retained
cubic timing. Its sibling CASDFFillEffect owns the white destIn mask.
The later vibrancy highlight retains its matrix and clamp=1 but
model opacity=0. This is observed model ownership and sibling order,
not an actual GPU binding or automatic private hue producer.

The separate public CARenderer BGRA8/sRGB experiment has 56 native
offscreen grids, with 6 independent opaque uniform source tiles each.
Raw frames, configs, source, model records, and digests are retained
in `evidence/qualification/native-tint-v1`. The original 8 untinted
discovery/held-out grids establish 144 exact center RGB lanes with the
existing packed half face equations on a newly qualified 128x84
capsule for both styles and schemes. Each of four zero-alpha held-out
grids exactly equals the corresponding untinted native full BGRA
frame: 1,781,760 bytes total, including edges. Red and blue at alpha
0.5 produce identical full frames (another 1,781,760 bytes), yet
differ from untinted. This is a property of these inactive/offscreen
controls, not the active hue graph. Retained active red/blue native
container matrices differ, so general positive-opacity tint cannot be
selected as an inactive neutral graph without established context.

## Automatic integration and independent consumers

The ordinary singleton renderer now selects the existing exact
uniform-byte half-face route at 128x84 for Regular and Clear. It also
automatically selects the zero-alpha optical identity at that realized
capsule geometry on exactly uniform opaque decoded byte sources
(including Float32 transport). This preserves the original public
tint descriptor and nil-versus-zero distinction, not just its pixel
appearance. No new optical lookup table, raster scale dependence,
shader approximation, or general source reducer. Explicit unresolved
states, neighbouring geometry, arbitrary sources, positive opacity,
interactive descriptors and unions retain their earlier behavior.
No changes to Mosaic or the advanced portable path.

A host-confirmed inactive 128x84 public descriptor can also supply
its own matrix selection, without separately constructing tintOpacity
or a matrix:
`windowGlassForeground({surface,active:false})` (JS) and
`Effect::inactive_window_foreground()` (Rust). This path rejects
unqualified geometry/interaction and, in JS, active or conflicting
explicit inputs. It reuses the exact model matrix and existing
independent Rust, JS and WGSL appearance consumer. The host must still
supply sampled backdrop, composition destination, source coverage and
clamp semantics. This is descriptor-to-matrix/consumer integration,
not automatic native layer execution or positive tint equivalence.

Physical Apple Metal-3 WebGPU qualification: 384 exact center bytes
from both automatically selected untinted and transparent descriptors;
384 equal edge bytes between the two library routes; 192 explicit
foreground cases / 768 channels, max independent CPU/WGSL absolute
difference 6.675720221060999e-8 under the unchanged existing consumer
parity threshold. Native edge pixel equivalence of the library is not
claimed from the native zero-vs-nil equality.

## Positive-alpha composition and remaining uncertainty

Using the observed neutral matrix M, measured byte-domain destination
D, and actual alpha a, a candidate separates UNorm8 premultiplied
source quantization from destination attenuation:
`q(x)=floor(clamp(x,0,255)+0.5)`,
`out_i=min(255,q(a*(sum_j M_ij*D_j+255*M_i4))+
q(D_i*(255-q(255*a))/255))`.
This candidate has 0/72 discovery mismatches at alpha 0.5, but **25/576
held-out lane mismatches** across the eight additional alpha values
and new source operands, all exactly one code. Every residual is
retained in receipt.json. A single final rounding of the continuous
source-over expression is already contradicted by 14/72 discovery
lanes; separate rounding resolves that discovery error but does not
prove the native binding or general arithmetic. Do not deploy this
candidate or relax a tolerance to admit it. Sample/destination
resource identity, actual packed half matrix, blend/quantization order,
and edge coverage remain discriminating dependencies. Native capture
and exact live color-to-optical binding are still missing.

The retained environment arithmetic study includes 1,920 LMS cancellation
contexts and case-specific directed intervals (not a global relative
tolerance). Pass 16 reuses that exact signed color/HDR evidence; its
transcendental one-word uncertainty can still amplify at cancellation.
No new headroom-to-optics or cancellation proof is admitted, no
tolerance is changed, and this does not identify hue production.

The five assigned ledger classifications remain unchanged. No baseline
uncertainty is eliminated; native hue-dependent active selection,
custom fill/glow, extended/headroom transport into actual optical
layers, dynamic backdrop/feedback and style-option composition still
require independent permitted causal joins. Preserve the denied
active-window restriction and all three Oracle obligations. Next:
distinguish packed matrix and blend resource ownership with authorized
non-key owned observations, and connect automatic feedback only where
the corresponding producer and consumer are proven. Do not treat
the inactive matrix as the active hue law.
