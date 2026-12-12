# LiftPortal foreground producer v2 — 2026-12-12

Successor to 189a459d3f65b27a251a2d2d82a4f0352929ad6e, on macOS 26.5.1 / Apple M2. This is a bounded research candidate, not full framebuffer equivalence.

## Causal evidence

The first foreground encoder is joined to its actual source allocation and the preceding post-background destination capture. Three aligned regular sliders bind ImageCaptureBackdrop directly. Sixteen fractional cases bind ImageOffscreen written by A2Xghfc or TmuaA2Xhfcu_IsrcCcl_Isqr. Captured transforms give integer copy origin; rectangle coverage is the product of pixel/rectangle intersection lengths, multiplied into premultiplied RGBA16F and rounded nearest even. The sampled source clamp is exactly [0.5,0.5,floor(w)-0.5,floor(h)-0.5] in texels. Native source copy and mask compare 48,216 + 42,216 channel words, zero mismatches. The potentially reachable guard (bounded by the swapped foreground displacement and an interpolation texel) matches 11,912 more words. Unreachable wider padding is not qualified; some contains stale/nonfinite data. One unsupported mini request was actually regular; one earlier dark-toggle capture omitted its mask writer. Both remain in adverse ledger; the latter was rerun with its missing writer observed.

Allocation selection: for the observed fractional slider, ImageOffscreen reuses the earlier track/fill allocation, width = 64*ceil(first positive fill width / 64), or track width when no fill exists, height 64. The first-use scissor and layer graph independently identify that prior producer. Prospective widths 63,64,65,127,128,129 yield atlas widths 64,64,128,128,128,192. Direct regular sliders use a separate 64x64 source; wrapped toggle uses 128x64. Swapped aberration lanes make atlas aspect ratio a causal operand rather than irrelevant padding. Guard outside the masked rectangle is zero only within the admitted footprint. Direct capture extends four points around the shape; accessible right/bottom guard is copied from the post-background target.

Toolbar: owned NSWindow event dispatch with posted drag and release executes actual NSSegmentedControl tracking. Selection changes from 0 to 1 after release. Three held root CARenderer frames reproduce exactly against an uninstrumented paired run. Native wrapper glass background dispatches occur; no slider-type foreground shader appears in this held capture. Do not transfer slider optics to toolbar selection based on this evidence. The toolbar selection portal's active effect remains unresolved.

## Default portable integration

JS and Rust automatically prepare the post-background composition before foreground evaluation, on active, fully lifted, pressed, observed half-point sizes, with no explicit binding override. Aligned direct admission is limited to regular slider; fractional slider and glass-toggle use bounded 64/128/192 by 64 atlas routes. The source producer renders only the logical capture region, independent of display magnification, then packs the source atlas. Explicit binding overrides, other geometries and other interaction states retain the prior route. The exact crop stage is separately tested with native words. Upstream host composition, continuous foreground interpolation, native mesh/derivative/coverage execution and native final compositing remain bounded; output equivalence is not established. No claim of native-equivalent color or interpolation is made. No optical coefficient was inferred from rendered pixels.

## Cumulative constituent frontier

| Control / constituent | Qualified advance | Next dependency |
|---|---|---|
| Slider track and fill | Previous paint/geometry lanes plus first producer atlas identity | Exact dynamic fill geometry and coverage |
| Slider background | V1 bindings, V2 post-background recapture join | Native source mip/field/raster producer and storage |
| Slider foreground | Exact copy, two masked writers, clamp, atlas size, reachable guard; automatic bounded default | Exact sampler/UV/mesh/field and final blend, temporal states |
| Slider displacement | V1 settled zero-height ablation | Transitional/nonzero route |
| Slider highlights | V1 individual ablations, V2 actual encoder boundary | Native mask effect and per-draw blend |
| Glass toggle wrapper/track | V1 wrapper lineage retained | Actual feedback and dynamic composition |
| Glass toggle lifted thumb | Both on/light and off/dark mask routes, bounded default | Second displacement, highlights, paired full-frame discrepancy |
| Toolbar wrapper | Paired active held root capture, native background dispatch | Exact active source and feedback selection |
| Toolbar segmented selection | Owned native press/drag/release and paired capture, no slider foreground dispatch | Selection lift/portal effect, timing, mask/paint |
| Glass-segmented | Earlier wrapper/matrix/geometry evidence retained | Paired held source and actual selection shader |
| Regular/clear/prominent buttons, ordinary segmented and menu | Prior evidence retained without changes | Remaining producer/temporal/coverage gaps |

Raw captures: ~/Documents/LP26Research/LiftPortal-20261212-v2-189a459. Compact corpus: evidence/qualification/control-lift-portal-v2/crops.{json,tsv}. Reproduce compact evidence via native/control-lift-portal-v2/verify.py with the raw corpus root. The finite replay count excludes unreachable padding and does not imply control-level accuracy. No publication is implied by this research record.

## Active toolbar background follow-through

36 native background bindings from four explicit Aqua/Dark Aqua rest/press cases, three intrinsic widths (184.5, 280.5, 318), height 36. The raw source texture identities show two mip levels, with inverse displacement axes equal to 0.5 / actual texture dimension. The actual blur word is f32(0.5333333611488342), from public blurRadius 2/3 and observed selected scale 0.5. The SDR shadow-alpha .08 is retained in the shadow matrix, unlike the previous zero-alpha toolbar override. The exact float32 shadow coverage scale is 1/24. These three changes make every decoded active no-bleed background uniform agree with captured native operands, after logical source mapping (f32 transport). Applied automatically at the three witnessed widths; inactive state, unobserved geometry, explicit face and explicit scale retain their bounded paths. No general width interpolation asserted. Key/fill graph descriptors at all four cases match: curvature .7, both amounts .5, heights 1, angles -pi/4 and 3pi/4, spreads pi/2, offsets zero and scales one. Native graph matrices and producer identity retained; a key/fill opacity ablation changes the three frame hashes, but a separately paired no-ablation run with the same explicit window appearance is still needed before an exact effect qualification. No guessed highlight rendering added. Narrow-width experiment did not finish a frame and is adverse.

## Qualification status

Final npm suite: 632 passed, zero failed, seven skipped (639 tests). Focused Rust suite (library, native_controls, control_lift_portal_v1, control_motion_v2, control_segment_motion_v4, native_control_integration_v1, native_transition_control_closure, control_solid_menu_v6): 57 passed, zero failed. Earlier all-features run was interrupted after 167 passing tests, so it is not a full-suite receipt. Both historical provenance lanes and new cases pass (44 tests). Retained crop corpus regenerates byte-identical JSON and TSV; 102,344 matched source channel words, including reachable padding. Hardware Apple Metal-3 (no fallback): 18 rendered cases, 3,456 CPU/WGSL channel comparisons, max absolute error 1.7881393432617188e-7; all 3,456 cold/warm float32 words identical. Existing browser regression: 11 exact predecessor frames, 880 exact words, three lifted slider cold/warm frames. These are portable cross-backend checks, not native frame equivalence. Full hosted CI and production publication not executed.
