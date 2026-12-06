# Pass 18 | Refraction and envelope investigation (partial; not qualified)

Starting main: `9e0347c376808ac61670163dc0c45930ea5a4eb3`. Previous main quality run: [47577330870](https://github.com/lukehanna12/liquid-plexiglass-26/actions/runs/47577330870).
Target: macOS 26.5.1 / 25F80 / Apple M2 G14G. Oracle main reviewed: `db696c3a43f0d1284103e4059c1cfe01ef7ca484`. This branch preserves the diagnostic source and an observed run summary, **not a complete evidence receipt**. The actual native readback archive remains in the isolated Mac checkout and must be transferred without alteration before qualification.

## Native observation

The authorized owned-process Metal diagnostic loaded the target QuartzCore `sdf_filter_vert_lph` and `glass_background_sdf_no_bleed_lph` functions and encoded a 64x4 offscreen RGBA16Float render target using explicitly supplied vertices, EDR, uniform bytes and source textures. The source texture was read back and checked against the uploaded bytes before binding it to the encoder. Two completed runs of the 52 final cases were byte-identical: 13,312 pixels / 53,248 half words in each run.

- 36 single-mip half-source cases: nine profiles, four independent deterministic sources (two opaque, two premultiplied varying alpha). Simple bypass, inner-only, nonzero outer-only, mixed refraction, signed amounts and reversed transition, distinct affine, exact threshold, fractional transformed normal, and negative mode.
- 16 rebound diagnostics: exact prior Pass 17 V2 analytic binding payloads (8 descriptors, 2 independent source seeds), with eight diagnostic zero padding bytes to the 272-byte shader layout; owned explicit BGRA8 mip lattice, dimensions matched to original binding. These are not new automatic captures and do not recover original texture content or upstream resource lineage.
- Each inner, outer, mixed, reverse, held, normal and threshold profile changed output relative to the same seed simple case. Each rebound seed pair differed. Negative-mode controls had zero output with zero shadow.
- No active-window or blocked operation was retried. Inactive mounted endpoints and actual explicitly supplied nonzero outer shader execution are distinct evidence domains.

## Arithmetic replay

Retained AIR SSA lines 71–80: matrix dot and half narrowing. Lines 256–271: inner half envelope with saturation, square root and subtraction. Lines 292–338: distance-dependent distribution, narrowed coordinates and LOD. Lines 347–437: active outer envelope, sampling, transition and four-channel mix. Lines 441–460: simple bypass. Lines 465–472: half RGB unpremultiplication using alpha floor 0x068e. The diagnostic Python replay implements independent binary16/f32 boundaries, Q8 source addressing and positive finite half accumulation. It compares 36 predefined combinations of envelope evaluation, coordinate narrowing and blend order; these are candidates, not native lowerings.

Observed best per-profile word counts from the completed Python replay (4,096 words each). Selecting the best candidate separately for each row is not a valid universal operator or proof.

| Profile | Exact | Residual | Max absolute residual for selected candidate |
| --- | ---: | ---: | ---: |
| simple | 4096 | 0 | 0 |
| inner | 4075 | 21 | 0.00244140625 |
| outer | 3939 | 157 | 0.0009765625 |
| mixed | 3836 | 260 | 0.00146484375 |
| reverse | 3780 | 316 | 0.0009765625 |
| held | 3735 | 361 | 0.0009765625 |
| threshold | 3898 | 198 | 0.002197265625 |
| normal | 3798 | 298 | 0.0009765625 |
| negative | 4096 | 0 | 0 |

No single exact native model established; no tolerance promotion or screenshot fitting. The best candidates generally contracted the envelope and kept continuous coordinates, contradicting a naive assumption that every retained AIR half instruction necessarily maps to a separately rounded physical instruction. This does not prove a specific contraction or texture addressing rule. 2,304 separately rounded coordinate-reference rows were generated; those are synthetic arithmetic references, not native intermediate readbacks. The native readback archive and full candidate statistics are not on this branch.

## Non-completion / handoff

Local Colosseum execution and subsequent health check timed out after the completed native/Python runs. Original isolated workspace: `/tmp/lp26-pass18.Fz0XTk0a`. Checkout `lp/`; native outputs `capture-a/`, `capture-b/`; generated artifacts `lp/evidence/qualification/native-refraction-v1/` include `cases.json`, sources, `readbacks.json.gz`, `capture.json`, `receipt.json`, and `coordinates.json`. Preserve these first. The diagnostic source here is a reconstruction of the executed source text from the retained tool results; compare against the local copy before merging. Local paths and process status could not be re-inspected after the outage. No cleanup was attempted because deletion could destroy unique evidence.

Outstanding: recover the exact evidence bytes and verify hashes; independently join Rust/JS/WGSL coordinate and optical consumers, physical GPU qualification, further mode/precision-selector/derivative/LOD controls, automatic active outer operand producer and same-event original background source lineage. No claim of native proof, status promotion, closure matrix/ledger change, immutable baseline reduction or runtime change. All 116 baseline operations and Oracle open obligations remain unchanged. Main was left unchanged rather than publishing a partial evidence set or triggering a release. Exact-commit full tests, build, release manifests and hosted CI are not verified for this branch.

Before any main merge, restore the evidence directory, execute `python3 native/refraction-v1/verify.py`, review the diagnostic assumptions, add independently qualified consumers where supported, update shared ledger/matrix with exact links, run all required checks, and clean the explicitly isolated workspace only once evidence is safely preserved.

## Independent portable follow-up

In an isolated Linux container, Node 22 and Python independently evaluated the separately rounded reference on all 2,304 synthetic coordinate rows: **16,128 / 16,128 exact output words**. This is coordinate-candidate parity only, not native readback or physical Apple GPU proof. A standalone WGSL candidate and optional browser harness are retained unqualified: WebGPU was unavailable on the initial page, and the secure localhost navigation was blocked by administrator policy. No blocked browser operation was retried. The Rust compiler was unavailable in this container; full Rust and WGSL verification remains outstanding. Run the portable check without the optional browser flag using `python3 native/refraction-v1/portable-check.py`. The draft must not be merged based on this synthetic result.
