# Native CPU arithmetic and numeric transport | sequential pass 02

Pinned target: macOS 26.5.1 / 25F80 / Apple M2; G14G identity is retained
Oracle provenance, not inferred from CPU arithmetic. Parent commit:
8bf2c5e17425202b3c13460f1cf4c1de0816f188. Baseline 116 operation IDs remain
unchanged. The Oracle repository and its pinned snapshot are not modified.

## Contract and evidence

`evidence/native-numeric-contract.json` covers all current ledger IDs,
including explicit operation order, widths, rounding, source paths, relevant
retained verifiers and unresolved boundaries. `native/numeric/contracts.py`
requires one explicit contract assignment per operation and rejects new
unmapped operations. It distinguishes unknown selection/producer boundaries
from resolved arithmetic; it is not a claim that all private operations are
observable.

`native/numeric/CPUProbe.c` is an owned process with explicit AArch64
FMADD (s/d), FCVT (s/d/h), FADD, FMUL, FDIV, FSQRT, FRINTA and UCVTF.
Two independent runs on the physical target returned the same 15,972 raw
words with FPCR=0; the probe does not modify FPCR. Both discovery and
held-out input batches are predetermined and independently reconstructed.
The complete compressed output, input hash, source hashes, compiler and
target fingerprint are in `evidence/qualification/native-numeric-contract`.
`native/numeric/exact.py` independently uses exact rational numbers,
integer nearest-even and squared-midpoint square-root comparison. It does
not call host FMA or approximate the expected results from the captured
words. Exact input zero signs are tracked independently of rational value.
No runtime Glass process, private API, or denied inspection is involved.

Replay:

```sh
python3 native/numeric/contracts.py
python3 native/numeric/verify.py
# On the pinned physical target only:
python3 native/numeric/verify.py --live
```

The portable verifier reconstructs input words and compares exact native
output words with rational, Rust and JS evaluation. A fixture includes
overflow, underflow, signed zeros, cancellation and ties. NaN/Inf active
input rejection is separately tested at public boundaries. Finite inputs
may produce nonfinite machine arithmetic outputs, retained rather than
silently converted; resolved library callers reject exhausted active
transport. NaN payload behavior of private instructions remains open.

A separate owned SwiftUI value-only probe, `PublicUnitPoint.swift`, ran
two identical batches of 1,024 public UnitPoint contexts (512 discovery,
512 held-out): 5,120 exact getter, setter and magnitude-squared output
words, including binary64 subnormal, signed zero and overflow. The rational
reference reconstructs all words; Rust and JS replay admissible lanes and
reject overflow instead of silently extending the active transport domain.
This does not establish private focus-event production. The separate
`unit-point-receipt.json` retains all raw words and hashes. The same
`verify.py --live` command recompiles and verifies both owned probes.

## Runtime corrections

- Shared finite binary32 fused arithmetic now corrects the exact
  finite/infinite midpoint, where the old emulation discarded a tiny
  residual after the binary64 addition. The product of two finite f32
  operands is exact in f64; TwoSum recovers the lost additive residual.
  The boundary between max finite and infinity is 2^128 minus 2^103.
  A negative infinitesimal residual at the positive midpoint returns
  max finite, not infinity, and vice versa for the negative midpoint.
  Ordinary retained affine/SDF FMA ordering is unchanged.
- The binary64 grid FMA preserves same-signed exact zero. The callback
  positive-product shortcut no longer returns a negative addend zero when
  the product is positive zero; the explicit Rust callback is a regression
  control. Neither fix implies private zero-sign observation for other paths.
- Rust's direct IEEE f64-to-binary16 value codec uses the significand and
  exponent bits, with integer nearest-even rounding, not host log2.
  All 65,536 half encodings round-trip as values (NaNs canonicalize); all
  adjacent positive finite midpoints and their neighbors, negative midpoint
  signs and overflow are tested. The independent JS value codec has its
  existing exhaustive tests. This is not the native sampler's ties-away
  final arithmetic or the fixed RGBA16Float target's truncation. Neither
  of those policies changes.
- Fixed-size JS resolved numeric ABI arrays reject holes before evaluating
  them. A missing active lane cannot become an invented zero, undefined
  radius, or silently missing field. The SDF raw automatic radius sentinel
  stays a uint32 value, not a JavaScript NaN payload. All opaque tail bytes
  of the 264/272-byte template survive prefix binding; byte-offset views
  and defensive copies are tested.

## Residuals and downstream owners

The owned FPCR=0 experiment establishes the selected public CPU
instructions on the pinned device, not global runtime FPCR or private
exceptional-state semantics. Keep numeric-cpu bounded-native and
numeric-transport portable at the parent level. The former advances from
instruction-derived; neither baseline uncertainty is eliminated. No
baseline node or Oracle obligation is closed.

Keep native finite execution distinct from mathematical continuous
geometry. Native f32 narrowing is used only at the identified boundaries;
output density is not native display scale. Preserve exact little-endian
byte templates and explicitly supplied raw sentinel words, integer
scissor coverage and sampler words. Rebase f64 logical coordinates before
applying local offsets; coordinate exhaustion remains an error or explicit
fallback, not a claim of unlimited precision.

Host-library functions such as pow/powf, log2/log2f, exp, log, sin/cos are
not covered by IEEE instruction exactness. Existing residuals are retained:
sRGB and P3 nonlinear transfer, signed cube-root LMS forward and composed
HDR near cancellation (maximum normalized 0.000424032 in retained
controls), six distinct underdamped terminal configurations with one-ULP
differences, XR code residuals and unsupported private producer/rounding
domains. Pass 04B resolves the seven earlier transformed triangle extent
steps in the observed public vertex-compact path; Pass 06 separately
qualifies the public rectangle projection and relation arithmetic without
establishing private operand reachability. Existing proofs for finite
resolved scalar/pair recurrence, cubic output quantization, sparse scale,
HDR inverse/norm/metadata and key layout remain scoped and unchanged.
The new corpus does not promote any of these to a general producer proof.
No G14G shader arithmetic, physical frame timing or active-display EDR
claim is made. No previously blocked access operation was retried.

Pass 03: start with env-public, env-platform, env-color-rgb-resolved,
env-color-p3-matrix-resolved and env-color-modifiers-resolved rows in the
closure and precision matrices. Use the exact linear, matrix and modifier
receipt joins, isolate nonlinear power and near-cancellation HDR paths,
and keep automatic palette/accessibility/environment selection open until
observed. Passes 05–10 reuse the fused/narrowing and transport contracts;
passes 22–24 reuse typed vector and host transcendental limitations.
