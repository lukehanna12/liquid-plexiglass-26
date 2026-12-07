# Internal compositor successors

Target 25F80 / M2 / G14G. The pinned Oracle retained exact native internal resource lineage for two A2Xghfc successor draws. This module adds explicit binary16 source-over operators for the first draw and the second draw after its coverage mask has been resolved. They do not replace the continuous geometric renderer or the authored host compositor.

The first successor uses the retained flat half source, half inverse-alpha, Float32 product and sum and half destination encoding, with alpha saturation. The second uses explicit half mask multiplication, half inverse-alpha and a single fused half rounding with exact integer dyadic arithmetic; attachment 1 is passed through byte-for-byte. Outside coverage both attachments pass through. The second successor does not derive the mask, vertex interpolation, raster coverage or native fwidth: those are separate prerequisites. Signed-zero and overflow behavior outside the retained domain are not native-qualified.

The independent original Oracle verifier validates 12 cases, 24 native resource joins, 13,744 exact first-successor affected pixels and 1,179,648 exact original/predictor attachment pixels for the second successor on its finite domain. The LP26 replay separately checks the first arithmetic against every affected native pixel and untouched pixels in all 12 cases. Rust/JS parity exercises both explicit operators. The second successor's portable arithmetic is not a replay of the complete native raster program. The active-display Q-stage remains open; no screenshot or inferred EDR metadata is accepted as proof.

Run `node scripts/compositor-parity.mjs` and `python3 native/verify_compositor.py --oracle /path/to/pinned/oracle`.

The independently recovered fixed_frag_lph_cph vibrant and backdrop-aware source-over helper bodies are now available as continuous logical appearance operators in both backends. They take explicit sampled and destination inputs, matrix, shape coverage and clamp operands. They are distinct from the exact internal A2Xghfc successor arithmetic and do not infer active-display lineage.
## Independent WebGPU exact half-word transport

`createNativeCompositorEvaluator` now executes the retained first and second successor arithmetic on WebGPU. The first uses exact f32 half-products and one f32 addition before explicitly rounded half encoding. The second uses signed 96-bit dyadic accumulation in three u32 limbs, ties-to-even half conversion, alpha saturation and bit-preserving secondary attachment. Inputs remain finite half words with unit alpha and explicit mask/coverage; no native rasterization or active-display selection is inferred. Cross-backend tests include the original 8,192 Metal controls plus additional full-range finite RGB and subnormal cases. The native hardware test uses LP_NATIVE=1.

## Pass 20 bounded executed resource lineage

See [Pass 20 handoff](PASS20_HANDOFF.md) for the 21-scene descriptor and stored-texture corpus, 108 capture-to-mip joins, same/prior-frame sampling dependencies and independently qualified ordered blend and capture-mip arithmetic. The explicit `nativeFiniteBlend` / Rust `finite_blend` operators require resolved fragment words and coverage. They do not infer native raster coverage, tile-local attachments or automatic presentation.

## Pass 20 strengthening

See [PASS20_HANDOFF.md](PASS20_HANDOFF.md#strengthening-original-source-integrated-spatial-frames) for the independently qualified owned original-source finite spatial frame route, actual ordered native attachment captures and blend controls, explicit resource-generation contract, density interventions and mounted timing frontier. The default continuous renderer is not automatically upgraded to native equivalence. Explicit public finite frame bindings remain separate from automatic mounted selection and tile-local state.
