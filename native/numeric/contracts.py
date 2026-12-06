"""Per-operation precision contract crosswalk. Unknown producers are not defaults."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/"evidence/native-numeric-contract.json"
RECEIPT="evidence/qualification/native-numeric-contract/receipt.json"
CPU="native/numeric/verify.py"

def read(p):
    return json.loads((ROOT/p).read_text())

# Each contract describes the explicit numerical boundary, not unrestricted
# reachability. No global rounding mode is assigned to an unknown operation.
GROUPS=[
("cpu", "numeric-cpu", "Binary32/64 nearest-even ordinary finite arithmetic; retained fused instructions have one rounding, not multiply then add. Preserve signed zero, gradual underflow and overflow classification in the owned FPCR=0 domain. Do not import this FPCR into private execution.", [RECEIPT,CPU,"native/verify-sdf-transform.py"]),
("transport", "numeric-transport sdf.prefix-assembly sdf.resolved-prefix-handoff", "Explicit f32/f64/f16 and integer widths; native template bytes are little-endian, 48-byte prefix with 264/272-byte enclosing layout. Pass 08 observes 144 actual 264-byte index-1 source arguments with alignment 16, signed Float32 modes and 0/1 transport; suffix preserved opaque; 272-byte native route not reobserved. Pass 17 explicit five-layout field/opaque-tail transport is byte-exact in JS/Rust/WGSL; noncontracted half reference is distinct from native lowering. V2 independently decodes exact binding words in WGSL optical consumption for exact half EDR, retains the normalized path for nonrepresentable EDR, and selects bleed before half narrowing. Copy opaque lanes without decoding/re-encoding; value-level binary16 nearest-even canonicalizes NaN; raw sentinels require raw integer words. Reject nonfinite active or exhausted transport; signed zero retained unless a documented numerical-only comparison; common-anchor f64 rebase is portable, not a native producer.", [RECEIPT,CPU,"docs/NATIVE-SDF-PREFIX.md","docs/EVIDENCE_POLICY.md","native/prefix/verify.py"]),
("geometry-transform", "sdf.transform sdf.half-extents", "Narrow transform a,b,c,d to f32 before axis norms and signed determinant; separate b*b/c*b then fma, sqrt and reciprocal f32. Half extents: f64 size*area, narrow, then f32 fma(0.5,word,-inset). Reject nonfinite or exhausted outputs; no native nonidentity runtime join.", ["native/verify-sdf-transform.py",RECEIPT]),
("geometry-bounds", "sdf.rectangle-expansion-union sdf.scissor sdf.descriptor-bound-selection", "f32 signed inset division widened to f64 before rectangle translation/expansion and union; empty branch explicit. Scissor lower floor/upper ceil with retained asymmetric clamps; integer transport rejected on disjoint range. Exact flag precedence, no guessed external clip.", ["native/verify-sdf-bounds.py","native/verify-sdf-descriptor.py"]),
("geometry-radius", "sdf.scalar-radius-selection sdf.corner-mode-selection sdf.shape-word-and-cache-dispatch sdf.shape-materialization", "Preserve raw uint32 0x7fe00000 automatic-radius sentinel; cached f32/indirect f64 floor comparison before final f32 equality. Mode-4 radius expansion/blend uses retained f64 constants then narrowing; mode-5 products are separate f32 lanes. Reject absent, exhausted or invalid active lanes. 56 repeated public native mode-4 register joins establish actual raw Float32 words, masked shape words, cache-clear/indirect-absent scalar selection and materialization; no automatic sentinel or other private source reachability.", ["native/verify-sdf-floor.py","native/verify-sdf-materializer.py","native/verify-sdf-descriptor.py","native/radius/verify_materializer.py"]),
("geometry-grid", "sdf.draw-topology sdf.grid-helper-inputs", "Compare f64 material threshold to widened f32 extents; f32 cut and step, f64 positions; shifted endpoints narrow to f32 then widen; f64 fused offset followed by f32 output. Exact signed zero for fused helper; integer grid counts are 0/2/4/6, not GPU mesh execution. Pass 08 observes 52 grid calls with exact 576 Double and 576 Float32 words on the local shifted routes.", ["native/verify-sdf-descriptor.py",RECEIPT,"native/prefix/verify.py"]),
("geometry-public", "geometry-public env-platform", "Public layout/affine and model coordinates remain f64; explicit native layout scale separately rounds edges, ties toward +infinity in observed paths, then divides and narrows content/snapped dimensions to f32 where observed. Retain the mounted twice-projected AABB and local edge rounding; public vertex compact conversion resolves the seven earlier triangle extent residuals. The separately observed public CGRect projection uses ordered fused affine evaluation at standardized corners and distinct intersection, empty and intersects rules. No arbitrary layout or private operand reachability.", ["native/verify-native-mounted-scale.py","native/verify-native-mounted-shape.py","native/geometry/refinement/verify.py","native/transform/verify_public.py","native/bounds/verify.py","docs/NATIVE_PUBLIC_RECTANGLES.md"]),
("rgb", "env-color-rgb-resolved time-material-hdr-encode-resolved time-color-hdr-chain", "Explicit f32 signed reciprocal and separately rounded affine transfer, then target powf; sparse P3 omits absent zero terms. Signed LMS power host-dependent. Exact directed integer reference encloses mathematical powers, conditional adjacent-word interval replays cancellation; finite observed domain only. Preserve signed zero, reject nonfinite results.", ["native/verify-native-color-resolution.py","native/verify-native-hdr-producer.py","native/environment/verify.py","evidence/qualification/native-environment/receipt.json"]),
("rgb-exact", "env-color-p3-matrix-resolved env-color-modifiers-resolved time-material-hdr-decode-resolved time-material-hdr-metadata-resolved", "Separate rounded f32 multiplies/adds in native sparse order, omit zero blue terms in first two P3 rows; opacity products sequential, headroom last modifier; HDR inverse uses f32 reciprocal, ordered cubes and matrix, zero-opacity branch; metadata not a color lane. Exact within existing resolved scopes, not automatic color selection.", ["native/verify-native-color-resolution.py","native/verify-native-hdr-producer.py","native/environment/verify.py","evidence/qualification/native-environment/receipt.json"]),
("face", "material-face-matrix", "Resolved f32 YCC affine constructor uses retained sparse FMA order; direct f64-to-half nearest-even for value codec, or explicit f32 narrowing before half where native ABI requires. Do not apply new FMA to separate operations; V4 resolves actual per-effect animated face from resolved readbacks and original uniform half source, retaining sparse f32 constructor and half face accumulation. Automatic scalar/clock selection stays bounded.", ["docs/PUBLIC_INTERFACE.md",RECEIPT,CPU]),
("blur", "source-scale source-mip-dimensions material-blur-radius material-blur-word material-blur-helper", "Float32 cache scale widened to Double transform product then narrowed; explicit f32 radius products, Surface bit7 halving, uint32 dimension converted to f32 before log2f/floor/ceil. Capture expansion f64 FMA with bounded integer inputs. Pass 15: 12 ordinary offscreen causal chains with exact Double radius and Float32 helper/cache/encoder word, six actual bounds/global gate reads, 36 mapped byte joins. Separate pre-mipmap scale and render affine operands; two separate Float32 products for uniform factor and word. Host log2f approximation and thresholds outside retained domains remain open; do not infer capture scale, alternate writers or actual integer dimensions.", ["docs/PUBLIC_INTERFACE.md","scripts/blur-helper-parity.mjs","native/verify-blur-helper.mjs","docs/NATIVE_MATERIAL_V1.md","native/material-v1/verify.py"]),
("half-sampling", "source-half source-mip-generation source-bgra-lod source-linear", "Distinct finite texture-format arithmetic: f32 coordinate multiplication/subtraction, quantized Q8 positions, Q16 weights and Q6 LOD; native half shared exponent truncation then ties away; BGRA8 integer code rounding; public blit is a separate path. Do not replace with CPU IEEE nearest-even conversion or claim GPU FP mode.", ["docs/HALF_SAMPLER.md","scripts/half-sampler-parity.mjs","scripts/bgra8-native-parity.mjs"]),
("feedback", "feedback-reduction feedback-notification feedback-branch feedback-target feedback-dynamic-face", "Resolved BGRA8 f32 weighted FMA and division; RGBA sums widen to f64 before weighted fused lane; tile reduction has eight f32 accumulators and fixed grouped sum order. Zero alpha sentinel -1, overflow rejected. f32 hysteresis comparisons, explicit 1/64 and 1/32 notifications/targets. Actual GPU footprint and scheduling not inferred.", ["docs/BACKDROP_FEEDBACK.md",RECEIPT]),
("spring", "time-spring-parameters time-spring-recurrence time-initialization time-finish time-retarget time-finish-resolved-scalar time-response-blend-resolved time-spring-resolved-recurrence time-spring-resolved-clock time-spring-resolved-merge time-spring-cross-family-handoff time-spring-public-parameters", "Resolved clock and coefficients f64; fixed 1/300 recurrence uses concrete scalar32 or scalar64/pair64 operations, with explicitly narrowed f32 scale, Float32 square before widening norm, ordered pair reduction and inclusive finite scalar terminal comparisons. Preserve logical/normal distinction and retained nonfinite exclusions, no general mixed vector or physical clock inference.", ["native/verify-native-spring-state.py","native/verify-native-spring-batch.py","native/verify-native-vector-merge.py","native/verify-native-cross-merge.py","native/verify-native-spring-parameters.py"]),
("cubic", "time-cubic-root-resolved time-cubic-quantization time-cubic-animation-resolved", "Resolved binary64 cubic root iteration/fallback; native final quantization multiply 2^20, nearest ties away, multiply 2^-20; vector output typed. Singular derivative absent, no arbitrary root instruction proof or automatic family inference.", ["native/verify-native-cubic-timing.py"]),
("circular", "time-circular-value-resolved time-circular-animation-resolved", "Retained binary64 circular sqrt expression order; Float32 vector velocity has separately rounded factors, Float64 scalar and pair order differs. Nonfinite derivative/velocity represented as absent, not fabricated zero.", ["native/verify-native-circular-analytic.py"]),
("analytic", "time-interpolating-factor-resolved time-interpolating-settling-resolved time-interpolating-logical-clock", "Host exp/log/sin/cos and sqrt in resolved finite analytic spring; Float64 tolerance 2e-12; 24 retained one-ULP terminal observations (six distinct contexts) remain bounded and guard terminal decisions. No universal bit exactness or private early-finish claim.", ["native/verify-native-circular-analytic.py"]),
("wrapper", "time-wrapper-clock-resolved time-wrapper-logical-resolved time-wrapper-repeat-resolved time-transaction-resolved-traversal time-animation-merge-dispatch time-animation-selection time-transaction time-clock", "Explicit finite f64 logical elapsed time and wrapper composition, integer repeat count and child-nil transition; transaction flags/identities are discrete. Reject exhausted state; no quantization of physical clock or proof of automatic transaction scheduling.", ["native/verify-native-wrapper-transaction.py","native/verify-native-cross-merge.py"]),
("sparse", "time-material-sparse-add-resolved time-material-sparse-scale-resolved time-material-mixed-norm-join time-material-extra-norm-reduction time-material-hdr-arithmetic-resolved time-material-hdr-norm-resolved time-material-style-key-layout time-material-style-key-mix time-vector-transport", "Sparse coefficients and ordered extra sums f64; scalar/HDR arithmetic lanes f32, separately squared then widened and added in retained grouping; key identity uses resolved 49-byte fields, 56-byte stride padding excluded, not native hash-table iteration. Reject nonfinite results and unqualified allocation/order.", ["native/verify-native-material-vector.py","native/verify-native-style-keys.py","native/verify-native-hdr-producer.py"]),
("focus", "time-material-focus-coordinate time-material-focus-spring", "Resolved UnitPoint f64 coordinates multiplied by 128 and decoded by division by 128; signed zero preserved and finite result required. Pure pair norm has separate f64 squares then add; event-derived private focus and mixed-vector evaluation not inferred.", ["native/verify-native-focus-coordinate.py","evidence/qualification/native-numeric-contract/unit-point-receipt.json"]),
("output", "display-transfer display-working-space display-encode", "Separate signed transfer/ColorSync real arithmetic and fixed output quantization: f32 source, RGBA16Float truncation toward zero (not generic IEEE half codec), BGRA8/XR retained code thresholds/round-even branches; host pow and XR residuals open. Native working space and actual display routing unknown.", ["docs/OUTPUT_COLOR.md",RECEIPT]),
("compositing", "comp-source-over comp-c-stage", "Retained finite resolved successor arithmetic, explicit format/alpha and operation order; native execution of alternative paths not inferred. Continuous counterpart and integer compatibility operator distinct.", ["scripts/compositor-parity.mjs","docs/EVIDENCE_POLICY.md"]),
("gpu", "numeric-gpu numeric-derivatives sdf.gpu-finite-execution optics-foreground optics-envelope optics-inner-refraction optics-outer-refraction optics-shadow optics-bleed optics-face-mix optics-holding-clamp optics-vibrancy optics-key-fill geometry-sdf-field geometry-sdf-shadow", "Resolved continuous real-arithmetic counterpart and finite captured ABI are not authoritative executed G14G instructions. CPU rounding does not establish GPU FMA, FTZ/DAZ, interpolation, derivative, half/fast-math or sample semantics. Pass 09 owned Metal precise/fast finite corpus separates RNE, signed zero, DAZ/FTZ counterexamples and measured transcendental errors; separate WGSL profile evidence admits distinct contraction outcomes. Exhaustive owned half unary and finite vector candidate corpus distinguishes mathematical reference rounding from lowering; no universal GPU mode, native instruction semantics or global error bound follows. Pass 10 explicit native mesh raster diagnostic retains exact sample counts and independent interpolant/derivative/fragment candidate residuals; no universal native quad or arithmetic semantics. Pass 19 independently repeated owned half-source/half-target controls qualify explicit seven-tap foreground and resolved straight-field background: separate half rounding, ordered fused half dot/accumulation, actual narrow/wide selector, alpha-first holding and final clamp/EDR. Explicit raw inverse heights and source format, no general geometry, native blended target, automatic operand lineage or executed ISA proof.", ["evidence/oracle/model/OPEN_PROOFS.json","docs/NATIVE-SDF-PREFIX.md","docs/EVIDENCE_POLICY.md","docs/NATIVE_GPU_NUMERIC_V1.md","evidence/qualification/native-gpu-numeric-v1/receipt.json","evidence/qualification/native-gpu-numeric-v1/extra/receipt.json","evidence/qualification/native-sdf-mesh-v1/raster-receipt.json","evidence/qualification/native-sdf-mesh-v1/fragment-receipt.json","evidence/qualification/native-foreground-v1/runtime-receipt.json","evidence/qualification/native-background-v1/runtime-receipt.json"]),
("mesh", "sdf.mesh-helper-execution", "Observed shifted-grid vertex transport: explicit actual binary64 transformed point4 narrowed to binary32, Float32 SDF arrays, UV fused Float32 position*scale+negativeOrigin then separately rounded multiply by supplied reciprocal; ordered u16 quad triangle expansion. Native 48-byte tail unqualified; compact eight lanes only. Other routes, transform/Surface producer and GPU binding remain open.", ["native/mesh/verify.py","evidence/qualification/native-sdf-mesh-v1/receipt.json"]),
("continuous", "geometry-vector geometry-coverage source-continuous event-hit-test optics-presentation comp-frame", "Portable logical real arithmetic evaluated at final sampling; native-coordinate precision is not viewport zoom. Explicit f64 rebase and finite f32 dispatch/fallback; reject exhausted representation, no fixed optical raster. Pass 10 supplies explicit final sample locations and viewport for native vertex coverage diagnostics; exact ideal dyadic edge equations retain three edge-sensitive 4x residuals, not a universal AA or native subpixel rule.", ["docs/EVIDENCE_POLICY.md","web/precision.mjs","evidence/qualification/native-sdf-mesh-v1/raster-receipt.json"]),
]
# Remaining operations are primarily unidentified producers/selection or
# heterogeneous surface models. List each by explicit stable ID; do not assign
# the shared CPU experiment to them as a proof.
UNKNOWN = {
"env-public":"Confirmed mounted public environment/descriptor inputs and same-context semantic words in finite inactive domain; automatic palette, actual high contrast, positive focus/accessibility/active state remain unestablished.",
"source-capture":"Actual crop, origin, format, density, resource identity and coordinate producer unestablished.",
"sdf.transform-source":"Private transform object and actual caller Double operands unestablished.",
"sdf.bounds-source":"Private source face/shadow rectangles and actual bounds precision unestablished.",
"sdf.clip":"External clip call and target-space selection unestablished.",
"sdf.radius-source":"Finite public explicit-scalar candidate joined to actual native raw radius word on cache-clear mode-4 occurrences; unrestricted writer, sentinel, cache and indirect public producer remain unestablished.",
"geometry-container-group":"Bounded mounted style/scheme group membership, current group order and retained element registration; explicit nonanimated remove/append and generation inputs. Arbitrary private group selection, animation and identity producers unestablished.",
"geometry-container-bounds":"Realized rectangle envelopes use ordered f64 logical offsets and extrema; exact model/presentation joins within observed domain. Arbitrary private bounds/coordinate producer unestablished.",
"geometry-container-union":"Finite observed union topology, first current member ownership and retained registration order; unrestricted native ordering, merger and finite raster/derivative arithmetic unestablished.",
"geometry-container-material":"Explicit inactive min/max and phase arithmetic bounded by mounted controls (90 field residuals retained); active phase 1 only in new API. Pass 15 independently confirms finite static extrema arithmetic; historical dimension/phase selection and general offscreen producer remain unestablished.",
"material-public":"Fresh hidden AppKit signed rectangle standardization and inactive style descriptor; mounted realized binary64 extrema separate from standalone snapped Float32 content geometry. Unrestricted public layout, environment and material history unestablished.",
"material-filter-scalar":"431 finite material rows: 15,947 exact numeric words, 862 Boolean fields; active Regular binary64 endpoint difference and separate Float32 opacity interpolation; explicit min/max and display scale, active 2x only. 90 historical residual fields isolated; private adaptive clamp, color, phase and input selection unestablished.",
"material-face-selector":"Finite lattice and off-grid selection; Pass 16 adds bounded exact uniform byte-source selection for the 128x84 capsule, including explicit zero tint. V3 exact 1/32 encoded sRGB lattice automatic half-face to tint at confirmed inactive 128x84. V4 removes the source lattice gate, qualifies 18 realized static style/shape/size domains, exact uniform byte and half source arithmetic. General native selector and nonuniform/active domain unestablished.",
"material-clear-face":"Measured Clear geometry/face rows; Pass 16 includes the 128x84 uniform byte-source capsule. V3 also qualifies the encoded dyadic half source and positive tint. V4 uses an effective half diamond followed by Clear RGB snap (Regular snap precedes diamond); broader finite shape controls. Unrestricted selection and active native input words unestablished.",
"material-tint-graph":"Finite static tint and matrix endpoints; Pass 16 observes inactive tint presence and exact Float32 alpha lane, gradient/mask sibling ownership, and hidden vibrancy. Continuation: exact inactive opaque half center, bias-first G/R/B fused-half, rounded premultiplication and fused source-over. V3 automatic qualified uniform source-to-face handoff and paired interior scope. V4 distinct BGRA8 premultiplied tint and alpha stores, half sampling, fused half source-over, byte store; exact static source-only interiors and resolved per-effect animated source/face join. Actual GPU resource binding, clock and active hue unestablished.",
"material-tint-hue":"Native hue/optical matrix producer unestablished; do not conflate with explicit HDR coordinates. Pass 16 inactive neutral graph is not an active hue law. Positive-alpha half center is exact over supplied pre-tint face, including same-frame mutations. V4 explains all retained byte discrepancies with intermediate quantization and all earlier nine half face residuals with the existing diamond operation. Active hue remains open.",
"material-bind-layout":"Explicit 224/264/272-byte little-endian binding; active consumed fields require exact widths and finite validation; Pass 17 adds versioned raw 224/264/272 and foreground 80/128 layouts, exact cross-backend field/padding transport, twelve same-draw sampled snapshots and 934 independently derived words; V2 independently constructs all 264 bytes for 48 distinct live analytic draws from resolved public geometry, material, selected cache and appearance context; actual upstream resource lineage and general automatic packing unestablished.",
"feedback-footprint":"Actual GPU crop, footprint, weights and scale unestablished.",
"time-nonspring":"Resolved cubic/circular/analytic child contracts are separate; no unrestricted family/parameter selection or exceptional policy.",
"time-transition":"Finite transition identity/materialize controls; arbitrary state, clock and optics unestablished.",
"event-dispatch":"Actual pointer, gesture, keyboard, focus and cancellation state unestablished.",
"event-hover":"Actual hover trajectory and numeric effect coupling unestablished.",
"event-press":"Bounded observed press state and motion; native input and timing producer unestablished.",
"event-activation":"Actual native activation state and clock unestablished; blocked analysis not retried.",
"event-optics":"Native event-to-material/optical numeric join unestablished.",
"control-layout":"Finite native layout controls, explicit geometry; arbitrary selection and precision unestablished.",
"control-button":"Finite button controls and material bindings; actual event/animation producer unestablished.",
"control-segment":"Finite segment layout, selection and transition controls; arbitrary producer unestablished.",
"control-slider":"Finite slider steps, pointer/keyboard and tracking; full native event/numeric range unestablished.",
"control-switch":"Finite native switch motion and dispatch; unrestricted timing and material state unestablished.",
"control-menu":"Finite public menu cases; complete native selection and output unestablished.",
"control-optical-bind":"Finite retained optical word bindings, no unrestricted producer or native GPU execution.",
"shell-clock-font":"Portable continuous glyph geometry and retained metrics; no universal native typography producer.",
"shell-clock-optics":"Finite retained clock scalar/optical fields, no complete native runtime producer.",
"shell-notification-state":"Finite observed notification layout/state; automatic native timing unestablished.",
"shell-notification-material":"Retained notification bindings; automatic native producer unestablished.",
"shell-apps-layout":"Portable/finite layout; unrestricted native geometry unestablished.",
"shell-apps-material":"Finite native material inputs, unrestricted producer unestablished.",
"shell-widget":"Finite widget controls, unrestricted state/optical producer unestablished.",
"shell-dock-layout":"Finite Dock geometry; arbitrary native layout/timing unestablished.",
"shell-dock-material":"Finite retained Dock bindings; actual source/output lineage unestablished.",
"window-state":"Finite state/activation observations; current blocked active analysis not retried.",
"window-material":"Finite measured profiles and inactive scale; actual activation-dependent optical producer unestablished.",
"optics-program-select":"Target-scoped selector proof remains exactly its existing scope; Pass 17 reproduces all six LPH table entries, separates logical units from physical Metal slots 1/3/4/6, and observes sampled draw state. V2 joins analytic slot 1/3/6 to the same encoder draw and routes the six selector IDs to independent bound continuous WGSL kernels; retained direct bleed/foreground execution is diagnostic only. Not branch-complete producer proof or shader numerical execution.",
"comp-topology":"Static model-layer graph, not actual GPU draw/resource order.",
"display-edr":"Actual display headroom consumption and tone-map ordering unestablished.",
"display-dither":"Native dither, seed/order and quantization unestablished.",
"display-present":"Actual final internal target, native frame identity and timing unestablished."
}

def build():
    ledger=read("evidence/native-render-state-ledger.json")
    ops={r["id"]:r for r in ledger["operations"]}
    assignments={}
    contracts={}
    for key,ids,rule,paths in GROUPS:
        contracts[key]={"rule":rule,"evidence":paths}
        for i in ids.split():
            if i in assignments:raise ValueError("duplicate "+i)
            assignments[i]=key
    for i in UNKNOWN:
        if i in assignments:raise ValueError("duplicate "+i)
        assignments[i]="unestablished-or-existing-scope"
    if set(assignments)!=set(ops):
        raise ValueError("unmapped/missing: "+str(sorted(set(ops)^set(assignments))))
    coverage=ledger["sourceCoverage"]
    rows=[]
    for i,r in sorted(ops.items()):
        key=assignments[i]
        paths=[m["path"] for m in coverage if i in m["operations"]]
        rows.append({"id":i,"ledgerStatus":r["status"],"contract":key,
                     "rule":UNKNOWN[i] if i in UNKNOWN else contracts[key]["rule"],
                     "evidence":sorted(set(r["evidence"]+(contracts[key]["evidence"] if i not in UNKNOWN else []))),
                     "registeredSourcePaths":paths,"residual":r["limitation"]})
    for row in rows:
        for path in row["evidence"]+row["registeredSourcePaths"]:
            if not (ROOT/path).is_file():raise ValueError("missing "+path)
    return {"schema":1,"target":ledger["target"],"baselineSHA256":ledger["baselineSHA256"],
            "scope":"Precision contract crosswalk, not a proof of all numerical kernels or private execution.",
            "operations":rows,"ownedCPUReceipt":RECEIPT,
            "invariants":["Native finite execution and continuous logical geometry remain separate.",
                          "No default FPCR, NaN payload or signed-zero equivalence is inferred for private paths.",
                          "Do not infer exact transcendental results from finite tolerance.",
                          "Opaque bytes are not numerical values; raw sentinels retain word identity."]}

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--write",action="store_true")
    args=p.parse_args()
    expected=build()
    if args.write:OUT.write_text(json.dumps(expected,indent=2)+"\n")
    elif read(OUT.relative_to(ROOT))!=expected:raise ValueError("stale precision contract")
    print(json.dumps({"operations":len(expected["operations"]),"scope":expected["scope"]}))

if __name__=="__main__":main()
