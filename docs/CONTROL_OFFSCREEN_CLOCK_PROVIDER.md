# Native glass program promotion: off-screen clock intervention

Same macOS 26.5.1 (25F80)/Apple M2 target, never-visible owned window, no external capture. Follow-up to the same-host state lineage study. 25 cases / 672 frame records, 363 alternate-program auxiliary resource joins. Frame numbers are zero-based. Public Metal tracer unchanged; no private buffer access. This is a bounded causal discriminator, not a recovered general selector.

## Necessity tests

Eight paired intervention traces, four arms repeated twice: render-only (no model update and no explicit layout after initial/background preparation), layout-only, unrelated model state, repeat backdrop. In each case the control retains the identical recorded layer graph throughout. All eight eventually transition to glass_background_no_bleed_lph, and after restoring the initial background with unchanged geometry, all eight retain the alternative program and differ from their initial output. This demonstrates that neither unrelated model state changes nor layout requests are necessary; returning to identical declared input and scalar graph is insufficient to guarantee identical output.

All eight read back an identical auxiliary texture, and all have a complete same-resource writer-to-consumer chain. One render-only repetition promotes during the background phase, the others at the intervention phase; no exact phase-count law is claimed. These eight traces have independent repetitions, not separate uninstrumented baseline runs.

## Explicit clock intervention

Fresh process per case, regular button, constant input, no model changes or extra layout. Initial warm-up frame retains sentinel and is excluded from rendered output. Two exact output hash classes correspond to the two fragment programs. Elapsed real time is measured independently from the caller-supplied CARenderer clock.

The nine 40-frame sweeps:
| Clock advance per frame (seconds) | First alternate frame | Clock offset at promotion |
|---|---:|---:|
| 0 (short delay) | none | 0 |
| 0 (long delay) | none | 0 |
| 1/60 | 25 | 0.4166666666666675 |
| 0.05 | 11 | 0.55 |
| 0.1 | 8 | 0.8 |
| 0.2 | 6 | 1.2000000000000002 |
| 0.5 | 4 | 2 |
| Jump from 0 to 1 at frame 12 | 15 | 1 |
| Advance 0.2 then hold at 0.6 | 6 | 0.6 |

The long frozen-clock case remains in the SDF program through 4.4469 seconds of elapsed real time. The faster clock increments promote despite much shorter real elapsed times. A clock jump is followed by promotion three frames later, rather than immediately. The plateau also promotes after the clock stops advancing. Four earlier explicit-clock trials and four real-time trials are retained, including timing differences, and corroborate the observed split. Neither a constant elapsed-wall threshold nor a fixed render-count rule is sufficient to explain these witnesses. The supplied frame clock is a causal input under these interventions, but the internal scheduling/cache promotion policy and any additional state remain unresolved. No exact promotion threshold, animation timing law or active-window behavior is inferred.

The verifier checks complete ordered command events, immutable graphs, phase/frame coverage, actual supplied clock schedules, native program identities, auxiliary writer/consumer joins, target hashes for the snapshot arms and stable output classes. It rejects a mutated clock schedule. These clock trials are trace-only except for the eight stored-attachment interventions; no general claim of non-perturbation for the clock experiments. No change to runtime or existing proof classifications.

## Reproduction
Build each retained Swift probe with -Onone, the existing compositor-lineage-v1/Trace.h bridging header and the unchanged compiled Trace.m object. Discriminator.swift accepts output path and snapshot mode. IdleProbe.swift accepts output path, trace mode, inter-frame run-loop delay, initial wait. ClockProbe.swift additionally accepts clock increment. ClockSweep.swift additionally accepts linear, jump or plateau strategy. Use fresh output directories/processes. The retained data, not an automatically imported rerun, is verified by native/control-offscreen-clock-provider-v1/verify.py.
