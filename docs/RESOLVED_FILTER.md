# Resolved native filter handoff | target 25F80 / M2

The Oracle's v5 reconciliation identifies nine validated scalar families on the retained live LPH route. The standalone library now directly consumes those relations rather than requiring callers to hand-pack all corresponding shader fields. The original v5 reconciliation record is retained under evidence/qualification/resolved-filter. The adapter requires a captured or explicitly constructed LPH template; all non-patched lanes (including SDF prefix and unresolved geometry operands) remain authoritative and unchanged.

| Field | Exact retained relation or bounded model |
|---|---|
| Displacement | Float32 diagonal +1/(4*source width), -1/(4*source height), 13 observed cases. Other dimensions extend that equation; unobserved transforms are rejected. |
| Main blur | Explicit radius, selected Surface scale and native transform through the established Float32 1.6 product. No radius-5 or Surface-selection law inferred. |
| Edge bleed and shadow blur | Active half-radius times Float32 0.4 on the retained route. Other selected scales require explicit resolved auxiliary words. |
| Shadow offset | Negated source x/y, with positive zero canonicalization, on the retained diagonal route. |
| Face, bleed, shadow color rows | Existing resolved YCC constructor, Float32 operations and half4 packing. All nine rows are written. |
| Shadow opacity | Explicit native half shadow-opacity word, not a producer for the distinct shadow-face factor. |
| Bleed darken | False maps to half2(-1,1); true maps to half2(1,0). |
| Holding-tone enable | Exact half 0/1. Other holding operands are unchanged. |
| Clamp | Native powf equation with explicitly supplied Context gamma and optional debug override. JS and Rust match the retained half words; unrestricted libm equivalence is not asserted. |

JavaScript exposes resolveNativeFilter and renderResolvedFilterFrame. Rust exposes native_filter::resolve, native_filter::decode and Binding::render. A binding can be refreshed on every frame for an interactive, tinted or static public descriptor. The supplied resolved matrices and template supersede the authored presentation optical approximation. The high-level rendering entry point rejects a mismatch between captured source dimensions and the actual immutable source lattice. This dimension is not the display density or magnification.

The test fixtures are authored combinations of retained held-out scalar controls and a captured base template with explicitly authored nondegenerate bleed and holding intervals. They are not native whole-filter captures. The three entire packed buffers agree byte-for-byte across Rust and JavaScript. The retained per-field v5 examples match exactly. Apple M2 and the software WebGPU regression test compare complete rendered frames. These are evidence for the selected-input arithmetic, not native framebuffer equivalence.

The adapter does not claim that an arbitrary public Glass descriptor supplies the resolved inputs automatically. In particular, adaptive backdrop feedback, timing, tint graph ordering, unobserved transform/Surface selection and final display processing remain unidentified. Using a resolved filter state avoids inventing these values; using an unresolved descriptor continues to select the separately documented portable presentation model.
