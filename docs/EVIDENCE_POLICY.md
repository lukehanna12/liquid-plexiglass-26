# Native-first optical and resolution contract

The pinned Liquid Plexiglass Oracle is the primary authority. A mathematical optimization may change the evaluation strategy, never the measured native constants, operators, parameter binding or arithmetic boundaries without independently justified evidence. Preserve the separate finite native execution and continuous real-arithmetic contracts. Do not silently smooth an observed discontinuity or replace an observed optical normal with the distance gradient. An open native operation remains open.

## Magnification
- Magnification neither improves nor degrades intrinsic optical fidelity. The same logical point, source, surface and time define the same field at every output density. Numerical precision may escalate only to preserve evaluation quality; only final pixel footprints and numerical error budgets may vary.
- No rasterized distance fields, normal maps, displacement maps, glass screenshots, dense fitted lookup tables or supersized internal render targets as a substitute for the equations. Fixed source pixels and their mathematical reconstruction are a separate concern.
- Evaluate the original vector geometry and optical operator at the final output density. Use local coordinates, stable algebra, adaptive curve solving and precision escalation, not more stored optical samples.
- Browser page zoom, device pixel ratio and viewport changes must resize and redraw the glass presentation, not scale a previously rendered glass canvas.
- The current dispatch policy uses a coordinate-error heuristic with a 1/16 final-pixel budget, independently rebased edge offsets, and a direct f64 CPU fallback for deep zoom. Its safety margin is not a formal whole-operator bound, and f64 remains finite. No arbitrary precision backend is claimed. Reject exhausted precision or ambiguous geometry; do not silently invent detail. Rust also rejects viewports that exhaust its coordinate precision. The ultimate goal is further precision escalation where resources permit.
- Fixed final antialiasing samples are integration of final pixel coverage, not a source of increased optical detail. Never change native-derived geometry or material to hide zoom errors.

## Mandatory continuous-rendering acceptance criteria

- A continuous route must evaluate distances, normals, curvature where used, refraction, rim lighting, shadows, masks and material appearance from the original analytic geometry and optical operators. This applies to glyph outlines and counters, arbitrary supported curves, merged surfaces and authored extensions. A fresh rasterized distance or normal field is not an acceptable fallback even if rebuilt on every zoom. Host-provided fields must meet the same contract.
- Display density or magnification must not select different geometry, font optical size, material constants or artistic lighting. A deliberate logical size change may select a different native size class or font optical size; zoom alone may not.
- Solve the nearest point and normal independently of final coverage. A bounded distance alone does not certify angular accuracy. On smooth curves derive the normal from the original tangent, not a finite difference of raster samples or a tiny offset from an imprecise nearest point. Preserve recovered native normal operators where applicable.
- Final-pixel quadrature, display encoding, and finite source reconstruction are permitted. Explicit native replay of measured finite buffers and arithmetic remains separate; never silently substitute it for the continuous route. Raw finite diagnostic GPU vector queries and tolerance-bounded cubic SVG arc exports are not unconditional strict-resolution guarantees.
- Test fixed logical points at 1x, 10x, 100x and 1000x and multiple output densities; additionally test deep zoom, curved rims, glyph counters, seams, interaction, merged fields, source reconstruction, final coverage, and precision exhaustion. Compare analytic normals against independent curve derivatives. Never use an enlarged old frame as a reference.
- Cache only immutable analytic inputs, topology, exact reusable intermediates, or losslessly equivalent operations with appropriate ownership and invalidation. No cached output pixels or raster optical fields. Ordinary shared entrypoints must inherit these optimizations; add regression coverage for future callers.
- Fail explicitly when original geometry, a host-supplied current outline, a required precision bound, topology, or numerical resources are unavailable. Finite f64 and fixed source information are limits, not proof of arbitrary zoom. A bounded vector approximation must retain its error and cannot be promoted to exact original geometry.

## Evidence hierarchy
1. Recovered native operations, exact retained bytes, binding traces and native arithmetic semantics.
2. Intermediate native numeric witnesses with independent held-out conditions.
3. Stable mathematical equivalence, invariants and independent implementation parity.
4. Controlled diagnostic inputs isolating individual optical operations when internals are unavailable.
5. Final pixel and presentation regressions. Never optimize recovered constants against a screenshot.

Use independently recovered native operations and matched native witness inputs for fidelity qualification. Record source identity, input, output, units and error. Unknown behavior is not a passing result. Pixel captures remain integration regression evidence only.

## Current limits
The Oracle's LG-SR-NATIVE, LG-Q-NUMERICAL and LG-P-SCALARS are open. Authored lighting, continuous blur-pitch selection, out-of-domain face extrapolation, tint, merging and interaction are unqualified browser projections, not new native evidence. They must not be tuned to beat screenshots or promoted to native rules. Preserve their explicit scope until stronger internal evidence replaces them. No claim of 100% native fidelity or unlimited magnification is made by the present finite implementation.

Explicit common-anchor rebasing removes avoidable large-world cancellation when surface, source and viewport share a nearby anchor. Independently supplied viewport offsets are applied after subtraction. This changes coordinate representation, not native optical equations. Local arithmetic remains bounded.

The finite RGBA16Float sampling compatibility operator now reconstructs the observed shared-exponent fixed-point truncation and half-away final conversion. Its tested scope is detailed in HALF_SAMPLER.md; do not infer private shader or display closure from its retained matches.
