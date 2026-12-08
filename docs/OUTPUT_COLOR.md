# Standalone output contract

These functions model explicitly supplied color operations. They do not infer native display choice, EDR headroom, tone-map, dither, quantization order or active-display lineage. The current presentation shader still uses its scoped browser sRGB projection.

## APIs

| Operation | JavaScript | Rust |
| --- | --- | --- |
| Signed extended-sRGB transfer | decodeSRGB, encodeSRGB | output_color::decode_srgb, encode_srgb |
| Seven-stage standalone ColorSync parameter model | standaloneDisplayConversion | output_color::standalone_display_conversion |
| Explicit fixed render-target encoding | encodeFixedOutput | output_color::encode_fixed_output |
| Explicit no-bleed LPH composite | airLPHComposite | air_material::composite |

The conversion model uses the retained signed curves and matrix, not an estimated display profile. Ten retained float input/output controls bound the real-arithmetic model error to 2e-5 per channel. Private arithmetic is not bit-certified. The fixed target candidate converts inputs to f32 first. rgba16Float uses a finite observed toward-zero model; linear XR uses a finite half-quantized intermediate model. The sRGB XR path uses nearest-even half conversion followed by the directly observed monotone positive output-code boundaries, signed reflection about code 384, and saturation. Both XR formats clamp alpha to [0,1] before nearest-even half conversion, without RGB transfer. These are target-bounded operations, not universal target GPU conversion laws.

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

The Rust and JavaScript implementations independently reproduce 2,448 explicit encoding, conversion and composite comparison cases. Run `node native/verify-xr-encoding.mjs` on the pinned target to reproduce the separate grayscale and alpha sweeps. The earlier mathematical candidate reduced RGB mismatches from 599 to 10 (five in each sweep) across 6,152 grayscale rows, with zero in the 2,052-row held-out near-black subset. All 10,240 alpha controls across the two formats reproduce after unit-interval clamping. The historical mathematical candidate had ten one-code RGB residuals; the recovered boundary quantizer eliminates all ten. These controls do not establish exact private arithmetic. LG-Q-NUMERICAL remains open: the standalone witness is not the actual native Glass runtime chain.


## Target-native XR quantization frontier

On 25F80 / Apple M2, two independently launched owned Metal processes per format reproduced 286,726 deterministic RGBA inputs: every finite signed binary16 value, its adjacent Float32 midpoint neighbors (including the half overflow boundary), extreme finite Float32 values and 32,768 independently generated mixed RGB/alpha controls. The original sRGB XR mathematical candidate disagreed on 621 rows; linear XR and alpha already matched. The complete native code streams and hashes are retained in `evidence/qualification/native-xr-frontier`. The new sRGB XR scalar encoder represents the monotonic fixed-format output quantizer as 639 measured positive binary16 transition words, followed by signed reflection and saturation. This is not a per-input fitted correction, sampled optical map, texture or display-density-dependent reconstruction. The independent Rust and JS paths reproduce all 573,452 format/input pairs exactly, while the separate original 300 retained format controls still pass. Use `node native/verify-xr-frontier.mjs` for fresh target capture and `node scripts/xr-frontier-parity.mjs` for portable replay. The evidence does not identify the internal hardware transfer-function arithmetic, prove every finite Float32 input, identify automatic format selection, or close active-display EDR/Glass output lineage.

### Native BGRA8 sRGB Float32 output frontier

On macOS build 25F80 / Apple M2, native Metal output measurements locate all 255 positive Float32 transition words for BGRA8 sRGB RGB quantization. Unlike XR, the operative boundaries are on the Float32 operand, not its binary16 representation. The explicit quantizer uses monotone code boundaries, negative saturation, and the unchanged linear alpha conversion. These are discrete format transitions, not rasterized optical fields or fitted color curves.

Two independent native runs each measured 354,557 cases: signed finite half-domain and Float32 midpoint neighbors, 32,768 mixed-word controls, nine Float32 words around each of the 255 transitions, and 65,536 uniform mixed-channel controls. The previous sRGB formula disagreed on 12,353 rows; the new model agrees on every retained row. The native transition search also ran twice. All native byte streams are hash-bound in evidence/qualification/native-bgra8-output-frontier. Run node native/verify-bgra8-output-frontier.mjs on the exact target to reproduce the evidence and node scripts/bgra8-output-frontier-parity.mjs to independently replay it through Rust and JavaScript. The internal hardware arithmetic and active-display Glass compositor lineage remain unproven.

## Explicit attachment successor (Pass 31)

`encodeFixedAttachment(bytes, sourceFormat, format)` and the Rust
`output_color::encode_fixed_attachment` accept tightly packed finite
little-endian linear RGBA16Float or RGBA32Float pixels. The independent WGSL
`createFixedAttachmentEncoder()` exposes the same explicit byte contract.
No implicit color-space conversion, alpha normalization, unpremultiplication,
display profile or tone mapping is performed. See [Pass 31](PASS31_HANDOFF.md)
for repeated native attachment and output-word evidence and remaining limits.
