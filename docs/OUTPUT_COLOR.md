# Standalone output contract

These functions model explicitly supplied color operations. They do not infer native display choice, EDR headroom, tone-map, dither, quantization order or active-display lineage. The current presentation shader still uses its scoped browser sRGB projection.

## APIs

| Operation | JavaScript | Rust |
| --- | --- | --- |
| Signed extended-sRGB transfer | decodeSRGB, encodeSRGB | output_color::decode_srgb, encode_srgb |
| Seven-stage standalone ColorSync parameter model | standaloneDisplayConversion | output_color::standalone_display_conversion |
| Explicit fixed render-target encoding | encodeFixedOutput | output_color::encode_fixed_output |
| Explicit no-bleed LPH composite | airLPHComposite | air_material::composite |

The conversion model uses the retained signed curves and matrix, not an estimated display profile. Ten retained float input/output controls bound the real-arithmetic model error to 2e-5 per channel. Private arithmetic is not bit-certified. The fixed target candidate converts inputs to f32 first. rgba16Float uses a finite observed toward-zero model; linear XR uses a finite half-quantized intermediate model. The sRGB XR candidate uses nearest-even half conversion followed by nearest-even Q13 RGB input quantization, signed extended-sRGB transfer and XR code conversion. Both XR formats clamp alpha to [0,1] before nearest-even half conversion, without RGB transfer. These are finite candidates, not universal target GPU conversion laws.

| Retained format | Exact rows | Maximum residual |
| --- | ---: | --- |
| rgba16Float | 60/60 | 0 |
| bgra8Unorm | 60/60 | 0 |
| bgra8Unorm_sRGB | 60/60 | 0 |
| bgra10XR | 60/60 | 0 |
| bgra10XR_sRGB | 60/60 | 0 |

These 300 rows are 100 format/value pairs with three repeats, not 300 independent stimuli. The former three sRGB XR residuals concerned one repeated input. The revised arithmetic is supported by fresh Metal target sweeps, not a per-value correction. The original compressed witness and both small float buffers are pinned in the Oracle manifest. The portable fixture is a deterministic reduction checked against the original bytes.

Run:

    python3 scripts/check-output-fixtures.py
    node --test tests/output-color.test.mjs
    node scripts/output-parity.mjs

The Rust and JavaScript implementations independently reproduce 2,448 explicit encoding, conversion and composite comparison cases. Run `node native/verify-xr-encoding.mjs` on the pinned target to reproduce the separate grayscale and alpha sweeps. The 6,152 grayscale rows reduce RGB mismatches from 599 to 10 (five in each sweep), with zero in the 2,052-row held-out near-black subset. All 10,240 alpha controls across the two formats reproduce after unit-interval clamping. Remaining RGB residuals are at most one code. These controls do not establish exact private arithmetic. LG-Q-NUMERICAL remains open: the standalone witness is not the actual native Glass runtime chain.
