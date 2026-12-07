# Pass 25 | Bounded container transition and inactive transfer

Starting main: 1b5071d9e4b07e057e725fe4951d833ab38652a8. Target: macOS 26.5.1 (25F80), Apple M2/G14G. The immutable 116-operation baseline, all ledger classifications, and three open Oracle obligations remain unchanged. No authored extension or default rendering behavior is modified.

## Native mounted evidence and scope

Eight owned mounted non-key SwiftUI runs: four broad mutation histories (separate discovery/held geometry, both schemes) and four isolated two-/three-member full-container transfers (Regular/Clear, discovery/held). Public stimuli include stable asymmetric geometry, multiple entering/leaving elements, interruption, reversal, incompatible style changes, explicit union merge/split, reparenting, same-effect-ID view replacement, and disabled-animation removal/restoration. Exact transaction markers and custom callback times are retained with ordered native model and presentation layer graphs, named direct SDF sources, filter inputs and weak process-local generation tokens.

**Observation limitation:** The user reported the diagnostic window was partially obstructed by another window and its shadow, and was not active. The recorded non-key/non-active state is deliberate, but visibility flags do not establish absence of occlusion. No unobstructed optical, active-window, native framebuffer or screen-pixel claim follows from these mounted observations. No further mounted diagnostics were necessary after the report. The separate direct native shader and physical WebGPU experiments use process-owned offscreen textures, not the covered window.

- 420 mounted frames, 945 named filter-to-direct-SDF source joins, 945 independently reconstructed model envelopes and 945 presentation envelopes, 1,644 realized element observations. 568 group creations, 556 removals and 377 retained; 989 element creations, 967 removals and 655 retained. Ten retained group order changes, zero surviving element owner/order changes and zero surviving group source-owner changes. These are observed model-layer lifetimes, not inferred private GPU allocations or logical view IDs. Simultaneous outgoing/incoming groups, intermediate union shapes and replacement/reparenting are retained rather than collapsed by logical ID or geometry.
- 340,247 actual custom-animation callbacks (60,466 scalar Double callbacks), 64 marked transaction traversals and 128 completion callbacks. The explicit custom animation is not an inference of the system default family, and callback time is not wall or physical display time.
- 48 isolated two-owner transfer frames, 240 realized model/presentation elements and 1,728 inactive scalar fields match within the existing 1e-6 tolerance. At 24 reverse-transfer frames the actual last matching scalar callback time divided by the declared duration independently reproduces both Float32 face opacities, 120 element rectangles (binary64 roundoff only), their unchanged 7-point radii, and 864 material scalar fields (error < 1e-12). The other 24 linear-transfer frames use the rounded incoming observer phase and complementary outgoing phase; they are bounded geometry/material observations, not clock proof. The full-precision phase is essential; individually narrowed face-opacity operands are not authoritative geometry/material clocks.
- Both branches preserve independent explicit parent/group/source and element generation IDs. Given unchanged base rectangles and actual incoming phase p, each branch uses its own phase q=p or 1-p, expands each axis by min(8,0.1*axis)*(1-q) on each side, and uses the expanded short-dimension extrema in the inactive profile before phase multiplication. Face opacity and signed refraction/bleed distance endpoints narrow to Float32 independently. No invented matching of native pointers across frames, no private allocator, no general reparent/union/interruption producer.
- The inactive blur opacity candidate has 12 residual words of 96 distinct observed fields even after testing Float32 intermediate ordering. The actual four blur alpha operands therefore remain explicit for binding. Earlier 90 temporal material residuals / 48 unresolved groups and 45+28 face descriptor residuals are retained unchanged.

## Offscreen native and independent execution

Owned target QuartzCore background shader (existing retained Pass 19 probe, straight-field geometry, process-owned explicit four-mip sources, no screenshot, no native mounted source identity) uses observed transfer phase/inner/shadow operands and blur alpha words with independently selected explicit source/matrix/context controls. Twenty distinct cases each independently repeated with raw all-zero blur distances, constant-first and constant-last controls, and finite dead-inverse normalization: 160 native draws / 163,840 stored output words including repeats. The raw coincident-distance and constant-first controls agree on all 20,480 words; constant-last differs in 7,695 words. Normalizing unused zero-amount outer/bleed inverse lanes to positive finite one also matches all 20,480 words. Independent Python, Rust, JS and physical Apple WGSL replay of the admitted finite control predicts all 20,480 native raw output words exactly. This is a finite, nonvacuous owned shader comparison, not unrestricted native degenerate-ramp or mounted draw proof.

The additive Rust/JS/TS nativeResolvedContainerTransfer / native_resolved_container_transfer interface returns both independently resolved source owners in explicit traversal order, and derives geometry, 18 inactive scalar fields and Float32 phase transport. Exact endpoint omission is explicit. resolveNativeContainerTransferBinding / resolve_native_container_transfer_binding preserves the raw coincident blur ramp bytes and produces a separate normalized constant-first binding for the existing continuous owned renderer. Host supplies actual blur alphas, raw template, current matrices, capture dimensions/scale, Context and source. This is not a complete actual native binding lineage; dead lanes of the normalized projection are explicit, not represented as the original native words. General decoder guards are unchanged. No native full-window renderer or arbitrary family/transition reducer is claimed. Independently projected native transfer geometry and scalars with an owned source and explicit matrices: 16 nonzero distinct CPU/physical WebGPU branches, 2,048 channels, max absolute error 1.1920928955078125e-7; all eight paired branches differ.

## Ledger dispositions

| Operation | Bounded Pass 25 advance |
|---|---|
| time-transition | Actual public callback-to-complementary reparent phase, independent resolved geometry/phase output, separate incoming/outgoing branches. Private implicit matching/interruptions, physical clock and general topology reducer remain open. |
| geometry-container-group | 945 additional named source/owner graph joins across mixed and interrupted histories, explicit dual-owner transfer and order. Automatic native identity and allocation remain open. |
| geometry-container-material | 864 full-clock and 864 rounded-observer scalar fields, 120+120 geometry elements; inactive expanded-extrema phase relation. Exact blur alpha producer and mixed style/interruption/tint composition remain open. |
| material-bind-layout | Explicit resolved transfer field packing, retained raw zero-distance words, separate admitted constant-first projection with direct native controls. Actual mounted argument and resource lineage not observed. |
| comp-frame | 20,480 exact independent native owned optical words and separate 2,048 owned transfer geometry/optical channels; original compositor presentation/texture lineage and output color remain open. |

## Reproduction

```sh
PYTHONDONTWRITEBYTECODE=1 python3 native/container-v1/verify-transfer.py
PYTHONDONTWRITEBYTECODE=1 python3 native/container-v1/verify-transfer-optics.py
node --test tests/native-container-transfer.test.mjs
cargo test --locked --test native_container_transfer
LP_NATIVE=1 node scripts/native-container-transfer-gpu-check.mjs
```

Source-bound receipt, raw captures, public stimuli, actual scalar replay, explicit ownership replay, direct native raw and control readbacks and independent optical fixture are under evidence/qualification/native-container-transfer-v1. Earlier physical sources are retained exactly, and new Apple physical regression receipts bind the changed runtime.

**Pass 26 dependency:** preserve the explicit dual-owner transition and distinct raw/normalized binding, full-precision phase requirement, and all previously guarded domains. Complete arbitrary logical identity/topology and material vector-to-writer lineage, automatic native source/target ownership, exact blur alpha production, interruption/merge state and presentation-clock scheduling remain unresolved. No immutable baseline uncertainty has been eliminated. Full Pass 25 completion gate is not met; bounded implementation qualification only.

## Subsequent strengthening

See [Pass 25 strengthening](PASS25_STRENGTHENING.md). Actual old/new public callback phases reproduce 246 stable/interrupted rectangles; independent incoming/outgoing registration order, largest-area short-side material selection (80 of 90 older field residuals eliminated), exact automatic inactive alpha arithmetic (824 observed words), and 55,296 independently replayed native owned optical words extend this bounded scope. The original residual and source receipts remain intact. Five incoming plateau mismatches, general topology and private source/material binding lineage remain open.
