# Pass 12 | Explicit public source sampling and mip generation

Target: macOS 26.5.1 (25F80), Apple M2/G14G. Starting commit:
6999bfb0eef50c5d2c672835c1130b71bba1227b. Program baseline remains unchanged.
The previous capture-grid handoff and pinned Oracle receipts are prerequisites,
not evidence that an owned public texture is the internal Glass texture.

## Measured contract

The six owned Metal probes in native/source-v1 capture raw uploaded parent
words, dimensions, native returned words and generated levels, with discovery
and held-out controls. Their compressed originals, deterministic fixtures and
receipts are in evidence/qualification/native-source-v1. Controls include odd
and one-dimensional shapes, impulse/gradient/checkerboard patterns, signed HDR,
subnormal half, zero and nonopaque alpha, independent mip contents, clamp-edge
coordinates, and neighboring f32 LODs. No desktop captures, private resource
access or screenshot fitting were used.

* 360 textures across RGBA16Float, BGRA8Unorm and BGRA8Unorm_sRGB: 1,368
  mip dimensions match max(1, floor(base / 2^level)). 95,112 isolated
  one-level stored components match exactly. 184,320 Float32 sample lanes
  are independently replayed from captured generated mip operands.
* The four explicitly encoded format probes and half special-value probe,
  plus independent discovery/held-out mip chains, reproduce 205,096 Float32
  and 205,096 half-return words per precision, with repeated native captures.
* Two XR formats add 10,184 exact isolated one-level stored words and
  10,240 Float32 return lanes from generated mip chains.
* Independent Rust, JS and physical nonfallback Apple WebGPU match
  105,296 single-stage stored components. The GPU qualification compares
  874,552 component results across stored, Float32, half-return and
  production AIR paths (some operands/returns overlap).

Spatial normalized f32 coordinate multiplication, center subtraction and
clamp-to-edge produce Q8 weights with midpoint-up rounding. LOD is converted
to half, clamped to available explicit levels, then floored to Q6. Products
use the retained Q16 weight lattice. For finite half taps the retained
alignment/truncation model and two-level exponent alignment are reused;
texture returns canonicalize signed zero to positive zero, without altering
the raw blend/trilinear APIs. The prior exact-dyadic public half blit model
has numerical counterexamples (230) on the expanded isolated-stage corpus;
the native sampler-based stage model matches, including zero sign.

For BGRA8Unorm, the rounded Q4 sample code divided by 4080 is correctly
rounded to Float32; half return is a separate conversion. Byte stores round
the actual Float32 result times 255, ties-even. Rounding through half first
or treating the rational as an exact store operand fails. For sRGB RGB,
decode the signed transfer curve on code/255 and round to Q12 (4095 scale);
each Q16-weighted product truncates by four bits, followed by rounded sum
shift 12 and division by 4095. Alpha is linear BGRA8. XR linear RGB uses
raw codes, per-product shift three, rounded sum shift nine, subtract 6144,
divide by 8160. XR sRGB RGB decodes (code-384)/510, rounds to Q13 (8192),
truncates each product by seven bits, then rounded sum shift nine / 8192.
XR alpha clamps raw codes to 384..894 before filtering; rounded sum shift
13 minus 3072, divided by 4080. XR sRGB RGB half midpoint ties are away
from zero, not ties-even; the alternative fails 2,558 observed lanes.
The independent Python arithmetic receipt records counterexamples to
untruncated products and the alternative XR alpha lattice. XR sRGB blit
stores require this native half return before the retained output quantizer;
34 differing store words are thereby resolved. Existing scalar output
thresholds are reused, with identity verification in the Python receipt.
No spatially fitted data or geometry density tables are used.

## Public interface and continuous contract

NativeEncodedMipTexture / Rust EncodedMipTexture explicitly select an
encoded format and supplied immutable mip chain; Float32 and half returns
are separate. Source dimensions, normalized sample coordinates and explicit
LOD are independent of output viewport density, affine geometry and zoom.
The existing AirMipSource BGRA8 optical half-return interface is preserved;
its explicit Float32 return is additive. Public blit helpers generate only
one independently submitted parent-to-child stage for half, BGRA8, sRGB and
XR. Explicit source levels can feed supported optical paths without baking
sample density into the continuous logical geometry. These are finite native
resource operators, not a claim that continuous reconstruction is the actual
Glass crop-coordinate producer. Encoded RGB is not implicitly premultiplied;
negative/HDR color and transparent-edge channels are preserved according to
the declared format. The native automatic decode/premultiplication order,
allocation, format, crop, affine binding, pre-mip scale and source identity
are not inferred. Pass 11's scale/flag descriptor remains the prerequisite.
No authored extension or automatic renderer selection was changed.

## Full-chain counterexamples and limits

Full-chain generation repeats exactly. However, comparing each generated
level with a separate one-level blit of its actual parent yields 2,686 half,
441 BGRA8, 423 BGRA8 sRGB, 344 XR linear and 365 XR sRGB differing stored
components (4,259 total). In 216 deeper texture cases, 407,448 partial-chain
prefix components agree exactly and 90,620 same-resource two-level view
components with the same parent agree with separately allocated one-level
blits. The view sequence differs from full-chain generation. Thus separate
allocation alone cannot explain the discrepancy, nor can varying the final
requested level count explain the shared prefixes. The retained
fused-frontier diagnostics reject candidate continuous/quantized intermediate
precision models. No exact multi-level generator is asserted, and a repeated
single-stage helper is not a replacement for native full-chain generation
or the private Glass blur diamond.

Actual internal Glass resource joins: zero. Source capture, native allocation
and format selection, internal premultiplication and affine/LOD binding,
and general multi-level generation remain unresolved. The seven primary
ledger statuses are unchanged: six bounded-native, source-continuous
portable. No immutable baseline uncertainty is marked closed. Further
native binding evidence must come from a permitted, nonvacuous actual
resource join; no blocked route was retried.

## Reproduction

Run native/source-v1/verify.py, arithmetic.py and fused_frontier.py with
Python 3; node --test tests/native-source-v1.test.mjs; cargo test --test
native_source_v1; and LP_NATIVE=1 node scripts/native-source-v1-gpu-check.mjs
on the target using an installed Chromium. The GPU receipt binds exact
operator/test sources and the physical output report. See the shared
closure matrix, render-state ledger and release provenance for the bounded
scope and downstream dependencies.
