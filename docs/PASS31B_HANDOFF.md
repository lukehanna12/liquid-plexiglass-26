# Pass 31B — owned color producer and attachment lineage

Target: macOS 26.5.1 build 25F80, Apple M2 / G14G. Exact starting revision:
`1064034815ff203164cab1bbcbd2c1a469f3e37f` (including continuous vector resolution and private npm integration).

## Results

- **Resolved public color transfer:** recovered the positive-normal Float32
  libm power branch from the public symbol in an owned process. Its 128 log
  reduction pairs, 128 exp scale words, polynomial coefficients, clamp and
  fused binary64 operation sequence are instruction-referenced constants,
  not fitted output values. The recovered calculation reproduces all 9,968
  old operands and 101,944 freshly generated controls, including neighborhoods
  of every old discrepancy and independent exponent controls. Two native
  evaluations agreed. Both ordinary Rust and JS color resolvers now execute
  the recovered branch instead of host pow. All 24,576 retained resolved
  public color words (including the 67 historical residuals) and 24,576
  explicit premultiplied words replay exactly. The old mathematical reference,
  primitive evidence and discrepancy files remain immutable.
- **Public inverse transfer:** 16,642 signed and threshold-neighbor native
  words agree exactly with the observed separate Float32 multiply/subtract
  and the same recovered power algorithm, exponent word 0x3ed55555.
  Inverse-transfer and separate CoreGraphics matrix experiments are retained
  as research verification; no new public API or implicit display policy.
- **Public owned image format selection:** 480 observations repeated exactly.
  With omitted or explicit nonlinear ImageRenderer mode, 84 samples selected
  8-bit sRGB and 36 selected 16-bit extended sRGB. Explicit linear mode
  selected the corresponding linear color spaces with the same counts.
  Extended-linear mode selected 16-bit extended linear sRGB for all 120.
  For these 360 default/nonlinear/linear observations, 16-bit storage is selected exactly when alpha is nonzero and at least one resolved linear RGB component is outside [0,1]. Extended-linear mode always selects 16-bit. These are single-solid controls, not a general source-surface format rule.
- **Public layer color and destination order:** 36 zero-initial identity
  controls cover two independently selected palettes, three public color
  spaces, three CARenderer destination options and two window color spaces.
  The independent recovered forward and inverse transfer and public matrix predict all 192 linear and encoded words of the original 24 declared colors without measured intermediates. All 576 model-layer words match the independently resolved encoded public
  Color in extended sRGB. Conversion of that actual encoded state via the
  public CGColor conversion API, then Float32 premultiplication and half
  rounding, reproduces 576 sampled first-draw words exactly. All 18
  window-space pairs agree. The omitted CARenderer option behaves like
  nonlinear extended sRGB on these controls; the explicit linear sRGB and
  linear P3 options produce their corresponding distinct outputs. The
  RGBA16Float render target alone does not select linear working space.
- **Distinct CoreGraphics linear matrix:** basis-derived binary32 matrix
  uses rounded green product, fused red addition, then fused blue addition.
  All 24,576 held-out RGB output words are exact. It is not the public
  SwiftUI Display P3 to sRGB matrix.
- **Owned mounted optical lineage:** 18 scenes, two runs each, actual
  public color sources, Regular/Clear glass or identity controls, three
  destination options. The unchanged Pass 20 tracing infrastructure records
  54 same-frame capture-to-mip joins, 126 same-frame and 54 prior-frame
  mip-to-glass joins, and 51 same-frame offscreen-to-target joins. The
  final owned target snapshot and direct readback agree exactly for every
  run. The unchanged Pass 31 encoder is fed that same live resource; all
  12,902,400 output words across five fixed target formats match independent
  encoding from the actual input. This does not independently regenerate
  native optical composition. All nine identity repeat pairs match; nine
  glass pairs differ by 4,480 pixels each. The sentinel initialization and
  zero-initial controls are separate; never count frame 0 as an established
  source/producer join.

## Remaining uncertainties and safeguards

The independent public CGColor nonlinear extended-sRGB to linear-sRGB
conversion differs from the recovered SwiftUI transfer on 8,681 of 16,643
controls. Preserve the actual public ICC metadata and raw residual corpus;
do not substitute the SwiftUI equation or a theoretical matrix into this
different conversion path. The native renderer's general source allocation,
actual system compositor working-space and destination/profile selection,
private optical operands, premultiplication for arbitrary layers and
actual system pre-display resource remain open. The owned offscreen
experiments do not inspect the system compositor or display framebuffer.
EDR, tone mapping, dither and presentation remain designated later passes.
No baseline operation closure, global fidelity percentage, relaxed tolerance
or changed operation denominator is asserted.

## Reproducibility

All retained raw repeated observations (1,489 files) are hash-manifested
inside 42 compressed archives under
`evidence/qualification/native-output-producer-v1/`. Native probe sources
are in `native/output-producer-v1/`. The existing Trace.m, Trace.h,
OutputBoundary and historical public-color corpus are reused unchanged.
The separate derived power-replay file is checked against both original
operand/output sources; the runtime uses only reduction constants.

Portable checks:

```sh
python3 native/output-producer-v1/verify.py
node --test tests/native-output-producer-v1.test.mjs
cargo test --lib native_output_producer_power_tests
cargo test --test native_output_producer_v1
```

The Python verifier independently checks the complete archive manifest,
observed arithmetic, forward and inverse transfers, matrix, model and
attachment joins, resource identity and five fixed-format outputs. It
also has a rational fused arithmetic fallback for Python versions without
math.fma. The JS and Rust tests independently verify the target power and
public-color runtime paths. The review layer preserves exact predecessor
runtime bytes and historical receipt bindings. The packed workflow includes
the raw replay in its existing portable lane.

The work is scoped to owned synthetic inputs, public native color APIs,
and readable code/constant pages of the public powf symbol in the owned
process; no protected process, desktop image, personal data, display
profile modification, or unrelated system setting was used.
