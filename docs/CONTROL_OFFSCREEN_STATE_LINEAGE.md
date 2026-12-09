# Off-screen same-host control state and auxiliary provider lineage

Target macOS 26.5.1 (25F80), M2. Owned hidden window, same CARenderer and target throughout each six-phase case. No screen capture. The model changes are public SwiftUI state assignments with animations disabled; not actual pointer events or active window observation.

Ten routes (nine controls and the no-control negative), each six phases: initial, background-only change, logical value/selection change, disabled, large size, complete restoration. Separate uninstrumented and existing stored-texture snapshot runs.

60/60 final-phase hashes agree across baseline and traced runs; 179/180 frame hashes agree. One intermediate slider restoration frame differs, and only 59/60 phases have matching last two traced hashes. All ten final restoration hashes equal the corresponding initial hash. No claim of exact animation or general quiescence. 329 stored readbacks / 25,613,312 half words, 360 completed command buffers, 200 glass draw joins, 35 alternate-program second-resource joins and 126 slider intermediate-resource consumer joins.

## New producer-to-consumer finding

All five glass-bearing routes follow the same observed program sequence:
- Initial and background change: glass_background_sdf_no_bleed_lph, each with a newly produced mip resource.
- Logical-value update and disabled: glass_background_no_bleed_lph, reusing the earlier mip resource.
- Large-size update: both fragment variants, with newly produced mip resource.
- Restore: original SDF variant and a newly produced mip resource.

In the non-SDF variant, fragment texture slot 3 still consumes the exact earlier backdrop mip resource. Slot 4 consumes a separate stored texture whose producing encoder contains TimgA2Xhfcu_Iscd and TimgA2Xhfcu_Irsd draws. This is a directly established auxiliary-resource lineage, including content hashes and writer/consumer ordering. It is not proof of the mathematical SDF encoding or its complete private provider selection. At identical geometry the auxiliary content is identical across Regular, Clear and Prominent button styles, remains identical across the tested enabled/disabled phases and changes at the larger size. Wrapper controls produce different auxiliary contents at different geometries.

The layer scalar graph is identical across the background and logical-value phases of each button, yet its output and selected fragment program change. These unrelated model variables are not used by the button declaration. Consequently, the recorded scalar graph alone is demonstrably insufficient to determine the rendered result. This sequence does not isolate whether elapsed time, resource caching, invalidation, or the unrelated model update is the causal selector. A no-update/time-matched experiment is needed.

All glass draw records have the correct uniform backdrop word (0x2359 or 0x39e9 in RGB, alpha 0x3c00) from the independently observed prior uniform experiment, including cached resources. The slider's three intermediate textures have identical content under the backdrop change; two change with the logical value, disabled and size changes while one remains invariant across all six observed phases. Individual private provider roles and pressed/lifted state are not yet assigned.

The verifier checks source and destination identities, writer order, stored texture data sizes, backdrop words, program selection, output hashes, completed commands and negative-control rejection for a corrupted slot-4 resource ID. No renderer coefficient or published package changes. Historical proof classifications are unchanged.

Reproduce with the prior build command, using Transition.swift, separately running baseline and snapshot modes in a fresh directory. The verifier checks retained observations rather than automatically importing the new run.
