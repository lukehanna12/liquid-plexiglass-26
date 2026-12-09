# Native render-state equivalence | research and qualification ledger

The objective is complete native render-state equivalence across logical space, continuous time and interaction, for the pinned macOS 26.5.1 / 25F80 / Apple M2 / G14G target. Deliberately authored extensions, including Mosaic, are excluded. This is the research objective; the existing six release gates remain necessary and distinct. A passing release or a portable approximation is never proof of complete native equivalence.

## External OS-window shadow input boundary

The project owner reported on 2026-12-04 that an adjacent, partially
overlapping OS window cast a shadow onto the inactive diagnostic window.
This is an owner-observed explanation, not an independently isolated
causal proof of all four changing automatic material operands.
The authoritative machine-readable scope is
`evidence/native-input-provider-scope.json`.

A standard website does not have access to unrelated OS windows' live
geometry, z-order, occlusion or cast-shadow fields. Acquisition of that
external input provider is outside the LP26 equivalence requirement.
This does not exclude page-owned/simulated windows and their shadows,
host-supplied backdrop content (including existing shadows), native
optical shadow response, active/inactive material transitions, or
automatic material producers for supported inputs. Do not invent a
provider, infer unobserved geometry, or treat a contaminated capture as
a controlled optical comparison. Keep the raw evidence and all four
automatic operand residuals; the admitted repeatability gate and strict
full-graph diagnostic are unchanged. No baseline or Oracle closure is
credited for the exclusion. Future passes use this boundary when
designing matched-input evidence, not as a waiver of unrelated errors.

## Inventory and measurement

The existing 19 QuartzCore SDF producer operations remain in native-operation-inventory.json. Its libraryLedger pointer extends that inventory to evidence/native-render-state-ledger.json. Baseline f214de60 records 116 operation nodes and 265 dependency edges, cross-references all 192 registered runtime/source entries (explicit exclusions for maintenance, diagnostics and authored extensions), all 404 recorded assumption annotations and all 86 retained Oracle capabilities and three open obligations. It is an initial comprehensive **family/sub-operation** baseline, not a claim that every unknown internal instruction has been discovered. Module/annotation links are conservative associations, not a claim of one-to-one semantic proof. Future discoveries must be added without removing or silently splitting baseline IDs. No global fidelity percentage is inferred from counts.

Each node names a stable operation ID, family, evidence, dependencies, status, and remaining native limitation. Edges express causal prerequisites for unrestricted equivalence, not merely code imports; a downstream node may be tested with resolved inputs without closing the upstream producer. A proof of an explicit consumer is not a proof of the automatic producer. Temporal feedback cycles are represented as forward dependencies through a resolved input/state at the current tick, with producer/retarget requirements separate.

- open: no sufficient executable native recovery in that scope
- portable: explicit mathematical or host counterpart; native equivalence unresolved
- instruction-derived: native arithmetic identified, with incomplete native domain or live joins
- bounded-native: native evidence supports a named finite domain; remaining uncertainty stays open
- native-proof: the stated operation scope has a retained structural or equivalent proof; only the scope is closed

The immutable initial ID/status digest is verified by native/verify-render-state-ledger.py. New evidence must update the explicit event history; full closure requires proof scope and independently verified evidence, not raw test counts. The ledger separately reports bounded-evidence advances and eliminated baseline uncertainties. The only initial native-proof node is the target-locked Oracle LPH selector proof, not overall renderer equivalence. Newly found subclaims are tracked as scoped evidence and do not inflate closure percentages.

Run:

    python3 native/verify-operation-inventory.py
    python3 native/verify-native-vector-dispatch.py
    python3 native/verify-render-state-ledger.py --json

The quality workflow runs all three plus the pre-existing source, parity, RI, package and performance checks. Crosswalk equality requires a deliberate review when registered source or Oracle evidence changes.

## Dependency-driven recovery queue

The verifier ranks unresolved operations by transitive unresolved dependents and prerequisites. A large dependent count is an upper bound on leverage, never a claim that all dependents close when a prerequisite does. The broad environment and arithmetic roots should be decomposed into experimentally tractable causal boundaries instead of treating them as one task.

| Batch | Shared boundary | Required distinguishing evidence |
|---|---|---|
| Native animation state | time-clock, time-transaction, time-animation-selection, time-vector-transport, time-initialization, time-finish, time-retarget | Reuse the new typed scale witness; trace actual concrete vector additions and norm, then capture paired initial/retarget/early-finish cases at same causal boundaries with retained typed operands. Record actual frame time separately from debugger latency. |
| Public-to-private material/geometry | env-public, geometry-public, sdf.transform-source, sdf.bounds-source, sdf.radius-source, material-filter-scalar | Batch public shape, size, tint, style, transform and environment controls with pre/post producer, binding and draw identity; reuse SDF and Oracle bodies; distinguish alternative private branches. |
| Shared capture/feedback | source-capture, source-scale, feedback-footprint, feedback-reduction, feedback-notification | Join capture crop/scale/format and actual GPU reduction resource to callback and material descriptor; perturb content and geometry independently. |
| Native finite arithmetic | numeric-gpu, numeric-derivatives, source-half, source-bgra-lod, optics-foreground | Recover and test G14G instructions using native bytes, direct nonvacuous configurations, operand witnesses and independent numerical execution. |
| Scene and output | comp-topology, comp-source-over, comp-c-stage, display-working-space, display-edr, display-dither, display-present | Same-event actor/action/resource lineage, multiple distinct nonzero inputs, exact intermediate words, no screenshot fitting. |

Use owned-process probes, static instruction analysis, retained Oracle evidence, independently implemented arithmetic and controlled held-out cases. Only use visual captures as secondary integration diagnostics. Keep unknown or contradicted claims open. Do not replace RI geometry with native raster caches or alter finite-precision boundaries to hide differences. CPU-only recovered state operators do not require inventing a GPU solver: their actual native operands must be carried to the independent GPU optical renderer, with cross-backend parity and exact source provenance maintained.

## First pass

The initial pass added the cross-library graph, the immutable denominator, the automatic dependency frontier and CI validation. It then used the existing backdrop spring instruction excerpt to trace five real scale sites through type erasure into the DesignLibrary concrete vector implementation. Fifty nonzero native Float32 scaling operations and eight complete early scalar recurrence iterations matched exactly. Both independently implemented feedback APIs now have a native-derived drift regression. The mixed vector's nonzero Double/sparse behavior, norm/early finish, general transaction timing and interruption remain open; the earlier 52 descriptor-word residuals are not waived. No rendering defaults, runtime shader bytes, or extension semantics were changed. The two bounded evidence advances are not counted as eliminated full baseline uncertainties.

## Second pass | native spring state

The 116-node baseline denominator is unchanged. The newly discovered resolved scalar completion and resolved response blend are admitted as two proper sub-operations, with separate accounting from baseline closures. The concrete scalar completion branch is proven only on its explicitly resolved finite inactive-other-lane domain; its parent time-finish remains bounded because generic norms, early-finish override and context selection are unresolved. The retarget parent advances to bounded-native on 52 native merge-clock and response-delta store joins, and the response-blend sub-operation has two exact live outputs plus 40 stiffness observations. The existing scalar recurrence now has exact replay across 26 solver calls and all 60 observed internal norm operands, ending in four native terminal branches. The Float32 norm and inclusive residual correction is implemented in both CPU backends. The explicit resolved coefficient arithmetic is used by both default spring paths. No authored extension or optical shader changes.

The next causal frontier is the concrete addition/subtraction and nonzero mixed vector norms, AnimationContext.shouldFinishEarly, generic merge velocity and displacement state, and an unperturbed same-event render lineage. The exact response-blend, threshold and clock boundaries should be reused rather than re-measured as independent visual curves.

### Resolved native spring batch

The public SwiftUI animation solver was invoked directly on 25F80 using an owned custom animation context. A deterministic 532-context batch records 6,228 native samples, including 198 spring-to-spring retargets (same-time, off-frame and repeated interruption). Three independent Python, Rust and JavaScript replays match 6,196 admitted samples exactly in position/velocity and completion flags. Eight unstable Float32 contexts encounter nonfinite norms; their 32 samples at and after the rejection are retained but excluded from equivalence. This is a direct numerical witness, not a frame-rate or optical-image fit.

Resolved finite integration and internal clock arithmetic have scoped proof entries; the immutable 116-operation baseline has not been redefined. Fresh explicit initialization and internal tick behavior advance to bounded-native at the parent level. Native private scalar addition/subtraction has 100 exact operand joins and one same-representation opaque sparse cancellation; semantic sparse keys, nonzero private pair lanes and extra dictionary are unresolved. The public resolved Float64 merge witness preserves the pre-merge velocity and acceleration while using the old animation's position at the merge time (or its target on nil), resets tick/start, and stores the old-minus-new response delta. Logical completion remains sticky.

This does not close the physical frame clock, automatic transaction producer, private material payload, early-finish override, non-spring animation or native optical frame equivalence. See evidence/qualification/native-spring-batch and native/verify-native-spring-batch.py.


### Extended generic and cross-family merge recovery

The 116-node baseline remains immutable. Three further batches directly exercise native SwiftUI public APIs: 432 Float32 and four-lane Float64 spring contexts (864 merges, 5,509 exact samples), 810 cross-family handoff contexts (5,712 exact samples), and 960 native family merge decisions. The spring retarget kernel now admits every supported vector domain, not only Float64 scalar. The previous non-fluid position is an independent input; its solver is not reconstructed by this handoff. The six tested non-fluid configurations reject merges as successors, while both tested fluid spring constructors accept. No unrestricted wrappers/custom animations are inferred.

A separately retained native constructor batch verifies 1,368 exact parameter triples for the public duration/bounce and interactive duration/extraBounce forms. The finite constructor mapping has a scoped proof entry (1,224 finite triples, 144 native infinite-damping sentinels explicitly rejected). These results expand public resolved animation coverage without closing automatic transaction dispatch, private material vector arithmetic, early-finish delegation, physical frame clocks, non-fluid evaluation or optical integration.


### Resolved cubic timing recovery

The 116-operation baseline remains immutable. Direct public SwiftUI probes add 25,832 cubic samples (5,852 discovery and 19,980 held-out) and 13,870 timing animation samples. All curve values, 25,813 finite slopes and both scalar position domains match exactly; 19 nonfinite slopes are explicitly absent in the portable result. The native output quantization instruction sequence is scoped as a proven resolved operation. The root reconstruction and animation evaluation remain bounded, since the native helper body and unrestricted input paths are not recovered. The non-spring parent advances from open to bounded-native. A join using the earlier native cross-family receipt reproduces 675 full timing-to-spring contexts and 4,758 subsequent samples without a captured prior position. No automatic control curve was replaced without a verified producer, and no optical shader or authored extension changed.

### Resolved circular and analytic interpolating recovery

The original 116-operation denominator remains immutable. Five proper sub-operations extend the inventory: circular value/derivative (proven finite resolved scope from retained instructions and 6,201 exact observations), circular animation (363 native samples), analytic factor, terminal gate, and logical clock. The 768 analytic contexts contain 15,360 direct native samples, including 8,556 active positions; scalar32 is exact and Float64 is bounded to 2e-12 relative/absolute tolerance for platform transcendentals. Native terminal observations repeat four target magnitudes per each of 384 parameter contexts, and retain 24 one-ULP differences (six distinct underdamped parameter configurations). 4,608 direct logical-threshold checks verify stiffness-only nominal completion in ordinary nonterminal contexts. Native terminal gates remain bounded rather than fully proven. The 135 interpolating-to-fluid contexts and 954 joined samples reuse the earlier receipt without captured starting positions. No native automatic control curve or shader was changed without verified producer evidence; Mosaic is untouched.

### Wrapper and transaction propagation recovery

The immutable 116-operation baseline is retained. Four admitted bounded sub-operations cover explicit wrapper time mapping, logical precedence, sampled repeat progression and observed ordered transaction propagation. The time-transaction parent advances from open to bounded-native. The evidence comprises 9,572 direct causal wrapper samples, 1,108 native wrapped solver samples, 3,771 direct causal repeat observations and 96 real repeat contexts with 16,243 admitted vector samples across four recovered animation families. Real hosted SwiftUI views produced 400 transaction updates, including 320 native glass-bearing updates, with 2,000 exact first-traversal checkpoints. Seven extra traversals (35 additional checkpoints) remain unqualified for causal scheduling. Native physical timing, event coalescing, private material producer/early-finish routing and unrestricted wrapper compositions remain unresolved. The source and release layers retain precise scope; no automatic optical curve or Mosaic implementation was changed.

### Private material vector arithmetic recovery

The immutable 116-operation baseline is retained. Six proper resolved sub-operations extend the inventory: sparse add/subtract, finite nonzero sparse scaling, mixed norm join, concrete HDR arithmetic, concrete HDR norm and extra HDR norm reduction. Sparse scaling and the concrete finite HDR magnitude-squared arithmetic are admitted as narrowly scoped native proofs. 178 direct sparse add/subtract joins, 80 scale calls, 30 mixed norm joins, 360 HDR arithmetic calls, 72 complete HDR norm joins and 44 extra aggregation calls reproduce the retained words. Four incomplete HDR norm traces are excluded, not silently filled. All actual private pair lanes remain zero in these probes; headroom variation did not produce differing fifth-lane metadata. Semantic keys, table allocation/order, full material state producer, private nonzero pair, event dispatch and early-finish policy are still unresolved. These observations recover concrete operations inside actual native tint/geometry animation, not an unrestricted producer or complete rendered-state equivalence. No custom extension or optical shader changed.

### Resolved HDR producer and inverse recovery

The 116-operation baseline remains immutable. Three proper resolved color-animation sub-operations cover the default signed cube-root LMS producer, inverse and finite metadata transport. The inverse and metadata transport admit narrowly scoped native proofs. The forward path retains a 2e-7 normalized tolerance for platform power-function rounding. 5,120 direct public contexts and 74 mounted getter/setter causal joins produce 51,405 forward fields and 102,565 inverse fields; all inverse fields are exact. The target forward replay is exact for 51,223 fields; 182 differ within tolerance. 4,392 differing native metadata pairs independently qualify the formerly instruction-only max rule, with 15,360 exact arithmetic calls and 5,120 norm observations. Private key generation, automatic native color-space selection, native color-space alternatives and optical matrix parameter producers are still unresolved. No custom extension or shader changed.

### Resolved material style key recovery

The 116-operation baseline remains immutable. Two proper sub-operations identify the pinned sparse key/animatable-data layout and the observed Regular/Clear semantic style mixtures. A causal native metadata join identifies ResolvedStyleProvider.Key as a 49-byte resolved configuration plus scheme with 56-byte stride, and reflection identifies nine configuration fields and their offsets. Static getter/setter thunk targets identify the previously anonymous pair as UnitPoint focusOffset. Two mounted style-switch batches qualify 200 multikey sparse arithmetic joins, 1,168 entries and 11 exact cancellations using four observed canonical keys; no native hash or padding identity inferred. The direct resolved getter/setter and owned-button event probes returned no relevant joins; automatic key construction and event-driven focus or interaction state remain open. No custom extension or optical shader changed.

### Resolved focus-coordinate recovery

The 116-operation baseline is unchanged. Two bounded sub-operations recover the public UnitPoint encoding/decoding and isolated composed spring trajectory, linked to the prior actual private focusOffset dispatch identity. 10,240 native public contexts qualify 133,120 exact coordinate/arithmetic/norm fields; 512 native public spring contexts qualify 7,853 sampled frames, 62,170 exact fields and 327 terminal states. The previous opaque pair is identified and its coordinate scale is known, but private nonzero focus source, full mixed vector evaluation, event timing and material-to-optical parameter selection remain unresolved. No custom extension or automatic shader changed.

### Explicit public RGB resolution and HDR handoff

The immutable 116-operation baseline is unchanged. Four bounded sub-operations extend the explicit color producer, P3 matrix, modifier transport and composed animation handoff. The native public batch covers 24,576 color resolutions, 24,576 exact isolated P3 matrix channels, 2,048 modifier contexts and 3,072 composed HDR payloads. Linear resolution and modifier transport are exact in admitted samples, nonlinear sRGB/P3 resolution and composed encoding are numerically bounded. The near-cancellation composed normalized residual reaches 0.000424032; individual-stage tolerances are not promoted to a global compositional guarantee. Automatic environment selection, hue-dependent private material optical production and complete render-state equivalence remain unresolved. No custom extension or shader changed.

### Mounted native environment-to-optics producer

The original env-platform obligation advances from open to bounded-native without admitting any new operation or changing the 116-operation baseline. 260 actual owned mounted inactive Regular/Clear contexts vary explicit environment display scale, style, scheme, enabled, direction, legibility, interaction, geometry dimensions and fractional off-center positions. Nine CAFilter fields match exactly (2,340 fields); 112 native CABackdropLayer extent pairs match exactly (224 fields). Positive layout edges round independently at the native display scale, ties upward, then the extent is divided by scale and narrowed to Float32 before the existing scalar equations. Native refraction endpoints are -1 and 1/scale-1. Outer refraction is disabled in these observations; the endpoint does not prove active refraction execution. Full graph equality holds for 31/32 direction, 30/32 legibility and 30/32 enabled matched pairs; differences are retained rather than claiming invariance. The attempted active-window batch remained non-key/inactive and is retained only as inactive evidence. General native environment, event, focus, accessibility, transformed/negative layout, source capture allocation and optical execution remain unresolved. No automatic renderer, Mosaic or viewport zoom behavior changed.

### Mounted shape, affine and compositing topology recovery

The immutable 116-operation baseline remains unchanged. The comp-topology obligation advances from open to bounded-native on 663 owned inactive mounted native Regular/Clear full-graph observations across seven public shape families. A consistent 13-node model-layer tree and named output/highlight dependencies are verified; actual GPU pass execution is not inferred. The retained 407 static projections and 256 transformed projections include 84 fresh independent affine controls after model construction. Public transformEffect maps to wrapper affine and layout-direction-dependent translation: 172 paired cases provide 1,032 exact matrix/position fields, with 84 further matrix checks. The observed bounds producer projects forward and inverse AABBs, snaps both local edges at the explicit native display scale, then projects forward and inverse again before circle fitting or Float32 content narrowing. Maximum static analytic residual is 2.842170943040401e-14 and transformed analytic residual is 1.3500311979441904e-13; seven transformed triangle cases retain one Float32-step extent differences, maximum 7.62939453125e-6. The actual resolved read-back rect supplies 5,967 exact optical and 5,967 exact element fields across 461 bounds-backed and 202 contents-backed cases, including 558 actual curve reads. Content-backed integer bounds expand by eight points per edge; 20 content CGImage metadata observations and 30 nil-content controls qualify the sampled image extent/format, not the separate backdrop capture resource.

Evidence is attached to the original transform, bounds and radius-source obligations, but their status remains open: the legacy private SDF inventory requires instruction-source ranges and these public model-layer observations do not establish them. No denominator expansion or private instruction proof is inferred. Actual GPU resource lineage, private descriptor selection, arbitrary geometry, source capture, native event and display execution remain unresolved. The previously blocked fractional-scale active-window analysis is not repeated or counted as qualified. Independent Python, Rust and JavaScript replay, exact source provenance, release gates and the continuous resolution-independent renderer are retained; no optical shader or Mosaic change.

## Sequential program pass 01 | closure worklist and owned observations

The shared dependency worklist and reusable measurement workflow are described
in [NATIVE_OBSERVATION.md](NATIVE_OBSERVATION.md). The worklist preserves all
116 baseline IDs and 37 admitted operations, and records the three current
Oracle obligations without changing their closure criteria. The owned public
Metal sampler fixture repeats the retained six-case Oracle domain in two
physical target processes, including actual texture readback, completed
command-buffer state, event/resource labels and GPU timing. All 49,152
half words match the independent numerical replay. This infrastructure
result does not close any baseline uncertainty or establish actual native
Glass GPU program or active-display lineage.

## Sequential program pass 02 | CPU and transport contracts

See [NATIVE_NUMERIC_CONTRACT.md](NATIVE_NUMERIC_CONTRACT.md) and
`evidence/native-numeric-contract.json`. The 153-operation precision
crosswalk and exact owned CPU boundary corpus strengthen numeric-cpu from
instruction-derived to bounded-native on the pinned ordinary CPU domain.
No original operation or Oracle obligation is fully closed; the parent
numeric-transport remains portable. Corrected FMA and signed-zero handling,
exact integer binary16 value conversion and fixed-width operand validation
do not change the continuous geometry, GPU shader or authored extensions.

## Sequential program pass 03 | public environment and signed color producers

See [NATIVE_ENVIRONMENT.md](NATIVE_ENVIRONMENT.md) and
`evidence/native-environment-contract.json`. 192 new confirmed inactive
SwiftUI mounted and 64 AppKit descriptor contexts retain actual public
state, resolved semantic colors, full model graphs and exact selected
filter/geometry joins. Separate immediate and stationary-sample repeats
retain discrepancies in four automatic face/shadow material operands;
full graph repeatability is not established. The high-contrast requests did not establish
increased contrast; no blocked active analysis was retried. Corrected
signed reciprocal/affine transfer and sparse P3 signed-zero transport
qualify 11,928 new direct public color contexts and 59,640 exact target
HDR payload fields. Independent directed integer power bounds and
conditional cancellation-safe intervals qualify the portable corpus
without claiming universal host transcendental equivalence. All five
primary nodes remain bounded-native, no baseline uncertainty or Oracle
obligation is closed, and authored extensions are unchanged.

## Sequential program pass 04 | public continuous geometry

See [NATIVE_PUBLIC_GEOMETRY.md](NATIVE_PUBLIC_GEOMETRY.md). The two
public path producers expose original polynomial controls, independent
axis compression, ordered uneven corner limiting and observed finite
affine materialization. 4,914 raw path contexts and 3,456 direct public
fill decisions are preserved with independent repeats and cross-language
replay. One transformed tiny capsule collapse is retained as a counterexample;
the previous seven mounted triangle extent residuals remain. Exact
rational control-displacement bounds justify continuous polynomial
representation for matched topology, not native private SDF selection,
arbitrary topology, normals, finite derivatives or coverage execution.
All five primary statuses and the immutable denominator remain unchanged.

## Sequential program pass 04B | public path storage refinement

See [NATIVE_PUBLIC_GEOMETRY_REFINEMENT.md](NATIVE_PUBLIC_GEOMETRY_REFINEMENT.md).
18,106 new native contexts with independent exact recaptures refine joint
compact command storage and affine FMA order, built-in corner coefficients
and the finite near-zero branch. The original 4,914 topologies now match
and common exact coordinate agreement improves by 19,419 words. The seven
prior mounted triangle residuals resolve by public vertex conversion.
Continuous outlines bypass finite collapse. All primary statuses and
immutable denominator remain unchanged; private and exploratory residuals
remain open.

## Sequential program pass 05 | public affine and private source frontier

See [NATIVE_TRANSFORM_SOURCE.md](NATIVE_TRANSFORM_SOURCE.md). 12,288
direct native public affine cases match 98,304 binary64 words.
420 independently repeated inactive mounted contexts match all 1,680
matrix words and 836/840 positions, with 84 observed clip boundaries.
Individual singular discard and nested/flattened non-equivalence are
preserved; exact readback remains necessary. Private caller selection
and nonidentity execution are not certified. The experimental private
adapter and failed verifier are quarantined; no baseline status,
denominator or Oracle obligation changes.

## Sequential program pass 06 | public rectangles and private bounds frontier

See [NATIVE_PUBLIC_RECTANGLES.md](NATIVE_PUBLIC_RECTANGLES.md). Six
owned public CGRect batches repeat exactly in 17,313 native contexts.
Independent rational replay reproduces 623,268 binary64 words and
69,252 flags, including signed extents, negative/subpixel origins,
degenerate and touching intersections, and fused public affine AABB
projection. Rust and JS reproduce the new direct public relation and
projection corpus. Public null, empty and intersects are distinct; the
public union rule is not the private empty-face omission. All six
private primary statuses stay unchanged, as no new private caller or
target clip boundary is established. Pass 04B resolved the historical
seven triangle narrowing residuals; no new credit is taken for them.

## Sequential program pass 07 | public shape routes and live radius selection

See [NATIVE_PUBLIC_SHAPE_ROUTES.md](NATIVE_PUBLIC_SHAPE_ROUTES.md).
644 repeated native model-layer contexts qualify explicit shape families,
collapsed geometry, fixed content-image metadata and distinct curve rules.
72 independent owned public renderer processes yield 56 exact
descriptor-present/cache-clear/indirect-absent mode-4 register joins
and 16 no-completed-materializer observations. Actual raw radius
and masked shape words and native materializer output are retained;
the explicit scalar and shape-word/cache-dispatch nodes advance to
bounded-native. Radius-source remains open; corner mode and materialization
remain bounded-native. Automatic sentinel, cache-set and indirect public
producers, arbitrary descriptor writer, private bounds/transform/clip
and GPU lineage are not inferred. No baseline closure or authored
extension/default renderer changes.

## Sequential program pass 08 | resolved prefix and draw binding v1

See [NATIVE_PREFIX_BINDING_V1.md](NATIVE_PREFIX_BINDING_V1.md).
52 repeated native producer invocations join actual register assembly,
stored prefix, logical grid call arrays, draw-helper arguments and 144
full 264-byte CPU upload source arguments. All 2,496 initial bytes, 1,152
grid words and 38,016 upload bytes replay exactly with supplied optical
suffix. Public mode 4 and separately scoped diagnostic mode 5 support
signed and 0/1 transport sequences. Four primary nodes advance to
bounded-native; no immutable baseline closure. Backend, unshifted native
routes, unrestricted upstream private operands and optical producers
remain open. No mesh execution, native GPU numerical proof or default
renderer change.

### Pass 09 | Target GPU numerical qualification

See [NATIVE_GPU_NUMERIC_V1.md](NATIVE_GPU_NUMERIC_V1.md). Added reusable target-pinned owned Metal precise/fast and WGSL word corpora, exact rational/independent Rust/JS replay, compiler artifacts, measured error and counterexample contract, and a provenance-verified retained execution/AIR/candidate ISA inventory. The 36 actual foreground native-only draws reproduced nine distinct Oracle hashes and retained archive text identity. No authoritative G14G instruction proof, complete dynamic program inventory, or nonvacuous independent foreground AIR pairing is established. `numeric-gpu` and LG-SR-NATIVE remain open; baseline/status counts unchanged. The portable and physical qualification gates are distinct from native research closure.

The Pass 09 supplemental owned kernels add exhaustive raw binary16 unary input coverage and 4,096 finite vector cases. Exact rational reference sqrt/rsqrt/reciprocal match all positive finite nonzero half encodings; rigorous log2 reference has two one-ULP measured exceptions. Vector arithmetic-order candidates account for all tested outputs without uniquely identifying the actual native lowering. Both obligations remain open.

### Pass 10 | Native SDF mesh and final sample boundary

See [NATIVE_SDF_MESH_V1.md](NATIVE_SDF_MESH_V1.md). Actual repeated native grid/transform/quad/index helpers supply 14,784 exact written vertex lanes and 7,548 indices with prefix joins. Additive compact mesh transport leaves default rendering unchanged. Owned Metal draw resources using actual native vertex and no-bleed fragment functions compare captured mesh and prefix inputs against independent dyadic coverage, interpolation and continuous AIR-derived candidates. Native vertex coverage matches the owned stage at 1x/4x; the ideal reference has three edge-sensitive 4x residuals. Negative-only material and transformed, overlap, tie and multi-density controls are nonvacuous. Numerical derivative and fragment differences remain explicit; no native compositor binding lineage or authoritative ISA proof. Two bounded evidence advances, no immutable baseline closure.

### Pass 11 | Resolved capture descriptor (partial)

See [NATIVE_CAPTURE_DESCRIPTOR.md](NATIVE_CAPTURE_DESCRIPTOR.md). The explicit CPU scale/clamp/reciprocal and helper bounds descriptor preserves source density separately from viewport density. Twenty retained actual cache/Surface scale joins replay exactly. Two independent owned public offscreen runs yielded 96 nonzero destination diagnostics; 48 paired destination hashes repeat and 48 seed changes distinguish content. Actual native source identity, crop, format, density, allocation and timing were not observed. Public Metal capture destinations are unavailable; the attempted affine read back identity and all windows were non-key. Source-capture and LG-P-SCALARS stay open, source-scale stays bounded-native. No baseline closure or authored extension change.

Pass 11 continuation: see [resolved capture grid and Surface transport](NATIVE_CAPTURE_GRID.md). The local arithmetic and owned diagnostics narrow the residual; actual native source lineage remains open.

### Pass 12 | Explicit public source sampling and mip generation (partial)

See [NATIVE_SOURCE_V1.md](NATIVE_SOURCE_V1.md). Five public texture formats
have independent Rust, JS and physical Apple WGSL single-stage and sampling
replay against owned Metal raw operands. 105,296 exact single-stage stored
components, 205,096 repeated Float32 and half-return lanes each, and 874,552
physical WebGPU comparisons. Full-chain versus isolated-stage differences
(4,259 components) remain; 407,448 exact partial-chain prefix and 90,620
same-parent texture-view component joins narrow the boundary. No actual
internal Glass resource join or private producer proof. Explicit normalized
source state remains separate from continuous logical geometry; six primary
nodes stay bounded-native and source-continuous stays portable. No baseline
closure or authored extension change.

### Pass 13 | Explicit backdrop reduction and observed target transport (partial)

See [NATIVE_FEEDBACK_V1.md](NATIVE_FEEDBACK_V1.md). Signed/partial-group reduction matches 12,288 independently compiled ARM outputs in Rust, JS and Python; independent integer WGSL matches 4,096 tile words. Six first observer/settled face joins (two distinct lattice values), 156 nonvacuous owned destination readbacks and 4,608 resolved optical channel comparisons. Actual internal reduction resource/operand joins remain zero. The 52 prior dynamic-face word residuals and native async/cross-branch retarget producers remain open. No baseline status change.

### Pass 14: bounded mounted container topology and resolved ownership

See [NATIVE_CONTAINER_V1.md](NATIVE_CONTAINER_V1.md) for the independent
728-frame model/presentation qualification, retained registration order,
namespace-specific explicit union ownership, inactive profile, explicit
generation snapshots and preserved residuals. No baseline operation is
promoted to native-proof; private source/material/clock and arbitrary
replacement/merger producers remain unresolved.

### Pass 15 | Material scalar and blur producer

See [NATIVE_MATERIAL_V1.md](NATIVE_MATERIAL_V1.md). Finite inactive public
AppKit and mounted group geometry, retained active 2x arithmetic, exact
resolved scalar words, and 12 ordinary-copy offscreen causal radius/cache
chains with 36 actual encoder joins. All five primary operations remain
bounded-native and LG-P-SCALARS stays OPEN. The 90 Pass 14 temporal
material discrepancies and 48 unresolved groups are explicitly isolated.
No new active fractional-scale analysis or unrestricted producer claim.

## Pass 16 — partial face/tint integration

See [NATIVE_TINT_V1.md](NATIVE_TINT_V1.md). Added automatic native-derived
uniform-source 128x84 Regular/Clear face selection, including the
observed zero-alpha optical identity while preserving tint presence.
Host-confirmed inactive foreground selection now derives the measured
matrix from the public descriptor. 104 owned inactive models, 4,000
exact matrix words, 56 offscreen grids, full zero-alpha identity and
physical Apple WebGPU checks. Positive tint byte-composition candidate
has 25/576 held-out one-code residuals; no general hue producer or
dynamic composition is established. All five primary statuses remain
unchanged; no baseline uncertainty is eliminated. Active-window
restriction, original Oracle obligations, release gates, authored
extensions and immutable baseline are unchanged.

### Pass 16 continuation

See [NATIVE_TINT_V2.md](NATIVE_TINT_V2.md): exact positive inactive half-float center composition in 1,104 cases; 24 same-frame mutation phases and 37,440 filter words. Public HDR color handoff and independently implemented Rust/JS/WGSL. No active hue or general dynamic resource identity claim.

### Pass 16 follow-up | V4

See [NATIVE_TINT_V4.md](NATIVE_TINT_V4.md). 348 owned invisible grids,
20,592 independent center RGB and 199,019,712 source-only interior RGB
comparisons, all exact on the declared domain. Effective uniform half
diamond and style-specific snap explain the earlier nine half residuals;
separately stored BGRA8 tint/alpha and fused half composition explain the
earlier byte residuals. Automatic ordinary positive tint selects the
qualified interior with explicit host-confirmed inactivity; the fringe
remains portable. 399 actual animated frame observations, exact 4,788
RGB comparisons from each effect's own resolved source and face operands;
222 counterexamples to substituting a separate untinted effect during
a combined transition. Not a recovered continuous clock or active hue
producer. All five material operation statuses remain bounded-native;
no baseline denominator change or new unrestricted closure.

### Pass 17 | Binding transport and resolved draw joins

See [NATIVE_BINDING_V1.md](NATIVE_BINDING_V1.md). Five explicit versioned layouts, six retained target LPH programs, 270 transport cases (65,424 bytes), twelve new sampled draw snapshots with 934 independently derived uniform words (2,320 bytes) and separate EDR half words; ten complete diagonal payload reconstructions with explicit unresolved operands. Twenty-four retained analytic copy-bind-driver joins remain distinct. Noncontracted half envelope reference: 24,000 queries, 120,000 words; native execution lowering remains open. No complete native producer/resource or temporal join is claimed. All four operation statuses remain unchanged.

### Pass 17 continuation | Integrated analytic background and raw optical consumer

See [NATIVE_BINDING_V2.md](NATIVE_BINDING_V2.md). Template-free explicit
settled AppKit inactive profile and native capture context compose prior
material, geometry, face and blur producers into the ordinary Rust/JS
background render path. Independent WGSL consumes raw bound words in
resolved filter/container frames with exact half EDR, retaining the
normalized fallback outside that transport. 72 exact same-draw analytic
copy/bind/driver joins (19,008 bytes), 48 distinct payloads from 16
descriptors (12,672 bytes), including transformed blur and the .125 cache
scale. Source resource slot 3 identity is joined at the encoder; private
upstream selection/texels are not. Retained independent direct
bleed/foreground executions remain diagnostic, not automatic live
producer joins. All six program variants pass bound-vs-normalized GPU
controls and prior V4 regression. No status promotion or baseline change.

### Pass 18 | Refraction envelopes and active material handoff

See [NATIVE_REFRACTION_V1.md](NATIVE_REFRACTION_V1.md). 178 owned
native cases independently repeated, 182,272 half words per run.
Active outer execution isolated by same-resource amount and
opacity interventions. 20 retained mounted observation-to-positive-mode
binding joins (560 exact refraction bytes, 10 enabled outer rows),
11 distinct payloads rebound to owned sources; automatic bounded
material-to-binding handoff in Rust/JS, existing raw WGSL consumption.
Independent noncontracted half coordinate reference agrees across
16,128 Python/JS/Rust/physical WebGPU words; native candidate residuals
and continuous reference residuals retained. Not a native G14G
lowering proof or original source resource join. No baseline closure
or operation status promotion.

### Pass 18 continuation | Causal finite refraction

See [NATIVE_REFRACTION_V2.md](NATIVE_REFRACTION_V2.md). 3,720 repeated
owned cases isolate intermediate SDF cast order, fused envelope subtraction,
Float32 UV transport, narrow/wide premultiplied mix, direct half division,
and right-associated half blur distribution. All 1,679 original residuals
eliminated on the declared corpus (36,864 exact output words); 228,864
fully covered four-mip words exact, including 48 discriminating
right-association controls. Rust, JS and physical Apple WGSL bound finite
point consumers agree on 335,168 native output words; prior GPU residuals
retained. Continuous geometry and default rendering unchanged. Explicit
finite point and native-half source required; no automatic frame geometry
or nonidentity appearance claim. No baseline/status change.

Pass 18 encoded BGRA8 follow-up: 224 additional independently repeated
owned cases, 228,864 fully covered four-mip output words exact. Existing
Pass 12 encoded sampler composed with the recovered finite refraction
kernel. Combined explicit half/BGRA8 Rust/JS/physical WGSL comparison:
564,032/564,032 words exact (552 cases, 141,008 points). No automatic
capture/format selection or geometry/appearance qualification.

### Pass 19 foreground bounded continuation

See [NATIVE_FOREGROUND_V1.md](NATIVE_FOREGROUND_V1.md) for independent nonvacuous seven-tap finite native replay and explicit opt-in Rust/JS/WGSL consumers. All 103,136 representative native output words match the independent CPU routes; physical Apple WGSL checks 100,408 words on both routes. The original blended pipeline key, automatic producers and universal ISA/dispatch proof remain open. No immutable baseline status change.

Pass 19 background continuation: see [NATIVE_BACKGROUND_V1.md](NATIVE_BACKGROUND_V1.md).
The initial constant-source candidate was extended using spatial four-mip,
isolated, holding and actual wide-selector controls. Across 1,206 independently
repeated owned draws (2,412 executions), Python, Rust and JS each match all
1,234,944 output words. Physical Apple WGSL matches all 1,234,944 words on
each of raw-bound and normalized routes, split into 886 nonconstant and
320 constant cases with the same final shader. The finite path composes
refraction, face, shadow, bleed, holding, clamp and EDR on explicit field
state and owned half sources; continuous/default rendering is unchanged.
The foreground and refraction physical receipts remain bound to their
earlier exact source layer; final-source hosted GPU replays are required.
No new target-native vibrancy/key fill evidence, automatic native source or
geometry lineage, unrestricted color/output pipeline, or authoritative
G14G instruction proof. LG-SR-NATIVE remains OPEN (0/11 full body
relations). No immutable baseline uncertainty closure or status promotion.

### Pass 19 optical strengthening

Direct owned target appearance and encoded BGRA8 optical source
qualification extends the existing bounded-native family without
changing the immutable baseline. See [Pass 19 handoff](PASS19_HANDOFF.md)
and [native appearance](NATIVE_APPEARANCE.md). The new corpus contributes
522,240 exact BGRA8 optical words and 200,704 qualified appearance words
with explicitly modeled discard, signed zero and quad-constant normal
state. The 497 varying-normal residual words are preserved. Native
automatic resource and geometry selection, arbitrary derivative modes,
and authoritative G14G instruction semantics remain unresolved.

Pass 20 advances bounded executed compositor lineage and explicit finite source/blend contracts; see [PASS20_HANDOFF.md](PASS20_HANDOFF.md). Full native spatial frame/presentation equivalence remains open, with no immutable baseline status promotion.

### Pass 20 strengthening
The named explicit owned spatial-frame operation advances from portable to bounded-native on independently repeated source-to-frame and live current-attachment recapture native scenes. The original default continuous frame path, automatic mounted crop/binding/geometry, general field/raster and active display are not proved. The native-density frontier retains 29 stage-word residuals in three controls. Varying-normal key/fill with resolved derivative now qualifies all retained and new controls. See PASS20_HANDOFF.md for details and evidence. No immutable baseline uncertainty is eliminated and all three Oracle obligations remain open.

Pass 21 strengthens the six existing timing/transaction entries without promoting any to native-proof or changing the immutable baseline. See [Pass 21 handoff](PASS21_HANDOFF.md) for exact nested wrapper and marked transaction replay, physical timing counterexamples and remaining clock-origin/presentation blockers.

Pass 21 strengthening connects the explicit resolved temporal reducer to the qualified finite spatial renderer; see [scope, exact counts and blockers](PASS21_STRENGTHENING.md). Existing proof classifications remain unchanged.

## Pass 22 bounded advance

See [Pass 22 handoff](PASS22_HANDOFF.md) for the public named animation selection and analytic solver boundary evidence. The 116-operation baseline and all closure criteria are unchanged. Private automatic control selection and exact unrestricted settling remain unresolved.

## Pass 23 bounded advance

See [Pass 23 handoff](PASS23_HANDOFF.md) for the concrete mixed material vector, actual nested HDR operation and multi-tint slot-order witnesses, finite target nonlinear residual discrimination, and explicit disposition of all 15 assigned operations. No native status is promoted; arbitrary automatic construction, nonzero private focus production, full getter/setter lineage and native allocation remain open. Prior animation terminal guards and the immutable baseline are unchanged.

## Pass 24 — bounded mixed spring state

See [PASS24_HANDOFF.md](PASS24_HANDOFF.md). Explicit mixed spring state integrates the recovered typed material vector with separate whole-vector norm orders, exact public merge and non-fluid handoff contexts, and actual private two-tint recurrence-to-gate joins. The original dynamic descriptor residual count decreases from 52 to 45; 53 new scalar positions and all corresponding white fields match exactly. No baseline status promotion, true private early-finish, automatic private initialization, or physical clock claim.

## Passes 23/24 strengthening

See [PASS23_24_STRENGTHENING.md](PASS23_24_STRENGTHENING.md). Four-key actual native material vectors, multiple slot traversal orders, exact recurrence and full normal finish branch evidence extend the bounded domains of the existing vector and spring APIs. The ledger classifications and immutable baseline remain unchanged; no claim of unrestricted private producer or physical-clock equivalence.

## Pass 25 bounded advance

See [PASS25_HANDOFF.md](PASS25_HANDOFF.md). 420 mounted non-key layer frames, explicit complementary full-group transfer with actual callback time, expanded geometry and inactive material extrema, separate raw coincident and normalized binding, and 20,480 exact independent owned native optical words. Window occlusion/shadow was reported; no unobstructed mounted output claim. General identity/transition producer, original GPU resources, mixed material/interruptions and presentation remain open. Baseline and closure statuses unchanged.

## Pass 25 subsequent strengthening

See [PASS25_STRENGTHENING.md](PASS25_STRENGTHENING.md). Separate logical registration and native generation identity, explicit scale-2 edge snap from actual prior/new solver phases, independent incoming/outgoing member orders, area-selected material dimensions and exact independently narrowed phase/complement blur alpha transport. The 90 earlier material residuals are reduced to ten without new regressions, and the 12 earlier blur alpha residuals are eliminated within the observed domain. Native mounted optical output remains unqualified; owned direct shader and CPU/GPU replay separately match. No baseline or ledger status promotion.

## Pass 26 | owned public event frontier

See [PASS26_HANDOFF.md](PASS26_HANDOFF.md). Finite independently repeated AppKit direct hitTest and logical coordinate conversion are bounded-native (17,568 hits, 34,056 local-coordinate fields including repeats). The 160 hidden-window sendEvent attempts produced no responder callbacks. Separate owned non-key inactive programmatic actions establish 32 public control binding joins and 128 explicit modifier checkpoints, not hardware input or private transaction scheduling. No native-proof closure; event-dispatch remains open.

### Pass 27 bounded interactive appearance

[Handoff and limits](PASS27_HANDOFF.md). No ledger status promotion: exact resolved pressed matrix law and explicit face transport expand the bounded native control domain; physical event/vector/optical causality remains open. The paired background-only control discriminates adaptive backdrop change from event-exclusive change. New full-chain GPU replay was blocked and is not represented as verified native evidence.

Paired private-vector strengthening: 58 actual residual-to-descriptor joins, 24 two-style mixed states, 58/58 exact continuous pre-settling positions and 348 zero pair lanes. Matched no-event controls preserve the same observer targets. One isolated zero-seed negative-control position and 67/174 fixed-light descriptor candidate field residuals remain; no positive event-derived focus or full native optical producer.

Pass 27 strengthening: 118 exact continuous mixed spring positions from four matched owned-process traces; 48/48 exact mixed white coefficients and 576 derived face-binding half words. A weighted candidate reduces the 354-field fixed-light comparison from 143 to 48 discrepancies; only the mixed white law is admitted. The explicit mixed face path agrees across 96 independent projected Rust/JS frames, at two densities. No automatic event producer, positive private focus lane or new native draw closure; ledger classifications remain unchanged.

### Passes 26–27 owned hover and optical strengthening

See [the continuation](PASS26_27_HOVER_OPTICS_STRENGTHENING.md): actual native hover callbacks and event-derived native foreground matrix-to-owned target shader joins advance event-hover and event-optics to bounded-native. Hit-test and press remain bounded-native; native structural dispatch and interruption evidence do not close their entire original scope. The baseline denominator and closure criteria are unchanged.

### Pass 28 | Owned window state and material handoff

See [Pass 28 handoff](PASS28_HANDOFF.md). The retained 286 activation observations and 567 fresh admitted actual 2x owned observations reproduce 31,561 scalar and 1,706 Boolean fields. 40 main-notification/profile and 14 scheme-request/commit joins distinguish main from key and responder focus; 96 state-selected projected frames preserve the existing optical consumers. The requested/committed selection includes scheme and activity, not a guessed native timing curve. All five primary operations remain bounded-native. Active fractional capture-analysis is not retried, and full native release certification remains hard blocked by missing active resource/material and timing evidence. Immutable baseline and six ordinary distribution gates unchanged.

Pass 28 continuation: see [settled activation and feedback qualification](PASS28_ACTIVATION_STRENGTHENING.md). The bounded resolved appearance/clamp recovery in the earlier strengthening is not an unrestricted automatic producer. New independent observer and settled dark compact arithmetic joins remove the explicit q=.5 fallback requirement at the observed 48/52-point sizes, with legacy override still accepted. No status promotion or fractional active retry.

### Pass 29 | Control declaration and geometry frontier

See [Pass 29 handoff](PASS29_HANDOFF.md). 28 owned processes and 1,888 observations, including 256 declaration assignments, 80 fitted segment layouts (256 item rectangles), 608 exact resting slider cell geometries, 176 direct local AX calls, 128 Return and 192 switch endpoint observations, and 400 SwiftUI graph checkpoints with 84 settled typed joins. The new bounded native control geometry modes are opt-in and the authorized action/assignment distinctions preserve existing guards. All seven control operations remain bounded-native. Full control producer, native interaction/timing, arbitrary SDK variants and native optical binding/frame lineage remain blocked. No immutable baseline reduction or status promotion.

### Pass 29 strengthening

[Integrated control handoff](PASS29_STRENGTHENING.md): 512 mounted intrinsic cases, 208 AX item rectangles, 760 active/key/main and 40 non-key graph checkpoints, 528 event and 154 toolbar checkpoints, 88 menu placements and two active private material traces with 35 exact mixed-spring positions/black coefficients. Nine white/alpha word residuals remain; private control event-selected animation producers and native resource lineage are not recovered. Independent 203-frame projection includes all supported routes and explicit face inputs; all seven control statuses stay bounded-native, immutable baseline unchanged.

### Pass 30: shell surfaces

See [Pass 30 bounded handoff](PASS30_HANDOFF.md). The nine shell operations remain bounded-native. Finite public CoreText alignment, Apps/Dock/notification geometry and owned profile transitions strengthen their evidence; no automatic private shell producer or original system framebuffer identity is asserted.

### Pass 32 | Owned reference-white EDR frontier

See [Pass 32 handoff](PASS32_HANDOFF.md). The explicit owned bitmap consumer is bounded-native: 768 actual ColorSync calls, nine resolved coefficient states and 2,304 exact Float32 words across independent rational Python, Rust, JS, physical Apple Metal WGSL and SwiftShader. The display-edr ledger operation advances from open to bounded-native; display-working-space and display-transfer retain their existing bounded-native statuses. Current headroom values 1 and 1.0490882396697998 were observed; the mapped drawable joins only the explicitly supplied target and pre-presentation bytes. Tagged P3 retains 240 of 2,048 half-word discrepancies. No active compositor source-to-post-compositor numerical witness or causal brightness/headroom transition is established. LG-Q-NUMERICAL remains open; the 116-operation baseline is unchanged.
