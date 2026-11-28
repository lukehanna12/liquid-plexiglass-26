# Standalone output contract

These functions model explicitly supplied color operations. They do not infer native display choice, EDR headroom, tone-map, dither, quantization order or active-display lineage. The current presentation shader still uses its scoped browser sRGB projection.

## APIs

| Operation | JavaScript | Rust |
| --- | --- | --- |
| Signed extended-sRGB transfer | decodeSRGB, encodeSRGB | output_color::decode_srgb, encode_srgb |
| Seven-stage standalone ColorSync parameter model | standaloneDisplayConversion | output_color::standalone_display_conversion |
| Explicit fixed render-target encoding | encodeFixedOutput | output_color::encode_fixed_output |
| Explicit no-bleed LPH composite | airLPHComposite | air_material::composite |

The conversion model uses the retained signed curves and matrix, not an estimated display profile. Ten retained float input/output controls bound the real-arithmetic model error to 2e-5 per channel. Private arithmetic is not bit-certified. The fixed target candidate converts inputs to f32 first. rgba16Float uses a finite observed toward-zero model; linear XR uses a finite half-quantized intermediate model. Neither is asserted as a universal target GPU conversion law.

| Retained format | Exact rows | Maximum residual |
| --- | ---: | --- |
| rgba16Float | 60/60 | 0 |
| bgra8Unorm | 60/60 | 0 |
| bgra8Unorm_sRGB | 60/60 | 0 |
| bgra10XR | 60/60 | 0 |
| bgra10XR_sRGB | 57/60 | 1 code value |

These 300 rows are 100 format/value pairs with three repeats, not 300 independent stimuli. The three sRGB XR residuals concern one input value repeated three times. The candidate does not fit them away. The original compressed witness and both small float buffers are pinned in the Oracle manifest. The portable fixture is a deterministic reduction checked against the original bytes.

Run:

    python3 scripts/check-output-fixtures.py
    node --test tests/output-color.test.mjs
    node scripts/output-parity.mjs

The Rust and JavaScript implementations independently reproduce 400 explicit encoding, conversion and composite comparison cases. LG-Q-NUMERICAL remains open: the standalone witness is not the actual native Glass runtime chain.
