# V22: isolated resting thumb composite

Three owned Catalyst native traces qualify the subdued resting thumb, with
98x40 light/dark and 68x40 RTL geometries. Native 16-vertex mesh, 54 indices,
quarter-rate source transform, and normalized source clamp match exactly.
The clamp excludes the final guard column/row: the wide case differs by
34 output words without it. The authored Metal replay of the isolated
TmuaA2Xhfcu_IsrcCcl_Icir draw matches all three root attachments.

The portable half sampler and source-over implementation independently
match 1,250,400 attachment words (including unchanged surrounding pixels)
using separately supplied coverage from the authored Metal diagnostic.
The implementation derives the sampling and blend; it does not infer
derivative coverage from output pixels. A portable analytic coverage
attempt retains small edge/join discrepancies and is not shipped as exact.

The fixtures qualify only the gated isolated composite: native label and
tail draws are omitted. They do not establish active-route A2Xghfc parity,
full-control fidelity, or production integration. The source texture and
coverage remain explicit operands. Raw traces are retained locally in
optical-v22.
