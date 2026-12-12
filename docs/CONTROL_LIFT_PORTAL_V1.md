# LiftPortal causal frontier v1 — 2026-12-12

Parent f936a697dce9c4ccd49a47fa8b578ffa4a24cc85; macOS 26.5.1 (25F80), Apple M2, owned mounted controls, CARenderer offscreen target. This is a bounded successor candidate, not a complete native equivalence receipt. Historical receipts are retained.

## Causal findings

Window-level CAPortalLayer references the source NSViewBackingLayer under AppKit LiftPortalView. It matches position and transform but not opacity; the ordinary content capture omits the lifted control even though the layer graph exists. Removing the destination portal removes glass dispatches. Root capture is necessary but is not a claim about WindowServer presentation.

The held regular slider has a 25 x 20 capsule CASDFElementLayer, radius 10; the small slider has 22.5 x 17.5; wrapped switch has 50 x 31. SDF displacement, foreground and highlights resolve to the shared geometry producer through their source-layer identities (displacement has an additional outer reference). Slider constituents are background, zero-height displacement, foreground and two highlights. Removing background/foreground eliminates corresponding shader; zero-height displacement removal preserves all three frame hashes; each highlight removal changes all three hashes in the plain scene. Highlight descriptors: amounts .5 and .25, angles -pi/4 and 3pi/4, height 1, curvature 1, spreads pi/2 and 200 degrees, global false. Background SDF output maximum 10.680426794936604, minimum -10000; foreground maximum 1, minimum -10000. Two vibrant matrices and clamp captured; exact mask execution remains unresolved. Wrapped toggle adds a separate outer material and second displacement constituent; do not equate it to a slider or extrapolate its highlight parameters.

In extended-trace/slider-0.5/events.json, sequence 427 copies owned target ID 1 to backdrop 52 (435), compute 438/439 and 443/444 produce mip surface 58; 456 binds that surface to background fragment slot 3, 463 captures 264-byte argument and EDR, 465/470 draw, 472 stores target. 478 re-captures this updated target to backdrop 62, 495 binds 62 for intermediate ImageOffscreen ID 3 (522), 528 binds ID 3 to foreground shader slot 3, 535 captures 128-byte argument, 537 draws. The foreground therefore reads a post-background recapture, not the original immutable input. Both optical programs use source-over, RGBA16Float, analytic SDF vertex program with 48-byte stride. Actual vertex/index bytes and all intermediate snapshots retained locally. Exact crop/remap/mesh and storage algebra not yet qualified. Native kernel names: glass_background_sdf_no_bleed_lph, glass_foreground_sdf_lph; upstream variable_blur_copy_base_mip_compute and variable_blur_downsample_compute_agx2.

## Default runtime candidate

42 observed lifted background bindings across six cases (one adverse on/off pair) support constant shadow matrix half words, base alpha f32(1.08), blur weights [0,-.25,-.35009765625,-.199951171875], distances [-10,0,0,0], and blurWord f32(3.2). The existing default shared lifted-thumb route now selects these in JS and Rust, with exact bounded admission of the degenerate ramp tuple and extended shadow alpha. The explicit scale override remains; actual source allocation/remap remains bounded. No claim of native equivalence at the zero-width ramp equality; portable left-limit convention remains. Positive-infinite native zero-height lanes are not decoded as ordinary finite active operands; existing inactive shadow displacement surrogate is retained. Foreground remains an approximation pending the separate post-background source producer. No visual fitting.

## Cumulative frontier (append to prior coverage; not replacement)

| Constituent | This pass | Next dependency |
|---|---|---|
| Slider track/fill | Root capture distinction; prior lineage retained | Exact continuous coverage, live transition selection |
| Slider lifted thumb background | Portal identity, geometry, writer/consumer chain, ABI/mesh captures, constant candidate | Native UV crop, prefix modes, sampled/analytic geometry producer, exact storage |
| Slider displacement | Zero-height descriptor, three identical ablation frames | Nonzero transitional masks and displacement |
| Slider foreground | Actual post-background recapture, argument/mesh/texture binding | Continuous nested source, exact intermediate writer and refraction arithmetic |
| Slider highlights | Two effect descriptor families, layer identity, both causal ablations | Exact mask and vibrant composition, shader joins |
| Toggle | Separate wrapper and lifted thumb observed; shared background bindings | Off/dark paired discrepancy, second displacement, both highlights, physical input timing |
| Toolbar segmented | Wide toolbar actual selected LiftPortalView identified; narrow window clipped item | Held portal capture with valid event-tracking runloop; native shader/mask route |
| Other controls | Prior coverage unchanged | Continue existing frontier |

Native observation corpus and probe sources: ~/Documents/LP26Research/LiftPortal-20261212-f936a69. Compact background argument evidence: evidence/qualification/control-lift-portal-v1/bindings.json. Tests: tests/control-lift-portal-v1.test.mjs and tests/control_lift_portal_v1.rs. No production publication from this research pass.

## Reproducible verification

`python3 native/control-lift-portal-v1/verify.py <retained-corpus-directory>`: verifies raw event SHA256, the 42 compact background binding records, 120 retained final byte streams, all five constituent ablations, whole portal removal and representative first-frame writer/consumer joins. Paired full-root slider cases: 17/17 frames match; glass-toggle light/on 3/3; dark/off 0/3 and standalone glass-segment 0/3 retained as adverse, not erased. Held content-only and forced-reveal controls each 5/5; original non-lift trace 12/12. No native equivalence claim for the candidate.

Full npm test: 626 passed, 7 skipped, 0 failed (633). Focused Rust: 46 passed, 0 failed (library plus native controls, constituent, motion, transition closure and new lift test). Historical source checks now use a new additive successor, preserving every prior reviewed source. The historical lossless test excludes only the five intentionally changed uniform fields and scope string from current-vs-prior equality; archived optimized-vs-prior equality still runs. All other fields retain equality.

`LP_NATIVE=1 node native/control-lift-portal-v1/gpu.mjs`: actual Apple Metal-3 adapter, no fallback, 1296 independent CPU/WGSL channel comparisons, max absolute error 1.209593618600735e-7. `LP_NATIVE=1 LP_UI_BACKEND=gpu node scripts/check-control-render-performance-browser.mjs`: 11 predecessor frames, 880 exact words, 3 lifted slider cold/warm frames. These are portable arithmetic and optimization qualifications only. Full hosted CI, all Rust integration targets and production package publication remain unexecuted.
