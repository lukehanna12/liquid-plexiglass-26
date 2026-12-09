# Off-screen control provider/resource lineage

Target: macOS 26.5.1 (25F80), Apple M2. Successor research on controls-native-geometry. No change to runtime control coefficients, original closure classifications, pinned Pass 35 audit, or package version.

## Experiment

An owned SwiftUI hosting view is attached to a borderless NSWindow that is never ordered front. The application is prohibited from activating; the window remains invisible and non-key. CARenderer writes to an explicitly allocated shared RGBA16Float Metal texture. No desktop, display, screen recording, or external process capture is used. The retained public Metal protocol tracer is unchanged. The initial strict sentinel check aborted because frame zero did not encode a target write; the corrected experiment preserves that observation and requires the next two frame hashes to agree and differ from the sentinel. The baseline and traced runs execute separately, with the same source and controls.

20 cases: nine control routes (Regular/Clear/Prominent buttons, ordinary slider/switch/segment/dropdown, glass-wrapped switch/segment) plus a no-control negative, at two background levels (0.125 and 0.875). Every case has three frame hashes. All 60 baseline/trace hashes agree exactly, including the 20 initial sentinel frames. The 40 subsequent frame hashes match their corresponding baseline and settle in each case. All 18 control/background cases differ from their matching no-control output; every route is source-sensitive in final output. These hash comparisons check observation perturbation and input sensitivity, not pixel equivalence against LP26.

## Exact finite resource joins

For each of the ten glass cases the verifier identifies the unique mounted glassBackground filter and the native glass_background_sdf_no_bleed_lph fragment program. A recorded target writer precedes a capture draw using that exact target as its texture input. Its ImageCaptureBackdrop attachment becomes the input of variable_blur_copy_base_mip_compute, whose destination texture is subsequently bound to fragment slot 3 of each native glass draw. The draw writes to the original target. The following rendered frame reuses the earlier observed mip resource. All 60 glass draw records have a bound fragment buffer identity and offset at slot 1. 374 total draws, 10 capture texture identities, 10 mip destination identities and 100 completed command buffers are recorded. Five non-glass routes (including the no-control route) have no glassBackground filter or native glass draw. The verifier rejects deliberately corrupted texture identity, visible-window state and baseline receipt.

This is a **finite off-screen resource-provider chain**, established with public command/encoder/resource identities and ordered draw events. It is not an exact private SwiftUI provider object-to-render-node identity join, an automatic scalar producer, or a shader-argument value proof. The two tested backdrop levels do not change the hidden-window face scalar pair: Regular/Prominent and wrapped controls retain black 0.800000011920929 and white 0.9700000286102295; Clear retains 0.20000000298023224 and 0.949999988079071. This is not the active-window adaptive face law. The attempted extension to actual packed parameter contents was unavailable; no parameter-content conclusion is made and no access restriction was bypassed. Resting ordinary controls have no glass draw in this domain, not evidence against their interactive lift states. No open dropdown or pressed control is included.

## Reproduction

From the repository root on the pinned Mac, using a fresh temporary directory:

```sh
D=$(mktemp -d)
xcrun clang -fobjc-arc -c native/compositor-lineage-v1/Trace.m -o "$D/Trace.o"
xcrun swiftc -Onone -import-objc-header native/compositor-lineage-v1/Trace.h evidence/qualification/control-offscreen-provider-v1/Probe.swift "$D/Trace.o" -o "$D/probe"
"$D/probe" "$D/baseline" baseline
"$D/probe" "$D/trace" trace
python3 native/control-offscreen-provider-v1/verify.py
```

The verifier replays the retained source-bound observations, not the new outputs automatically. Compare new experiment results separately; ephemeral object/thread IDs need not match between runs. The retained graph, encoder descriptors, and receipt are in evidence/qualification/control-offscreen-provider-v1. No images or runtime bitmap assets are shipped. The original off-screen compositor tracer and historical evidence are untouched.
