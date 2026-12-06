# Pass 19: finite foreground optical consumer

Target: macOS 26.5.1 (25F80), Apple M2. Parent qualification: 60108c8ee8551f5db7783aacb9ac6d02038212e6. The direct owned, offscreen Metal experiment binds the retained foreground SDF LPH entry with a 128-byte uniform and explicit EDR, owned RGBA16Float sources and unblended RGBA16Float destination. No automatic selection or private resource acquisition is inferred. The source upload is read back before rendering. This is distinct from Pass 09's blended BGRA10_XR pipeline key; its prior native-only receipt is not retroactively an AIR equivalence proof.

## Independent intervention and replay

794 cases, two independent runs (1,588 draws, 1,626,112 destination half words including repeats). Constant-fragment cases require all 256 pixels to agree before recording one representative half4. All native inputs, representative outputs, initial counterexamples and independent candidate comparisons are preserved in evidence/qualification/native-foreground-v1.

| Family | Cases | Exact representative output words |
| --- | ---: | ---: |
| Spatial | 56 | 57,344 |
| Edge | 42 | 43,008 |
| Constant | 64 | 256 |
| Single-tap and varied taps | 104 | 416 |
| Paired factorization | 528 | 2,112 |
| Total | 794 | 103,136 |

The initial fully covered spatial candidate had 4,830 residual words out of 56,448. The independent final candidate eliminates all. Isolated red, green, blue and alpha tap interventions (224 words) distinguish the seven sample locations and weights. The paired factorization includes alpha-only, straight, reciprocal, EDR and attenuation variants with identical independently selected tap sources. A Float32 accumulation followed by half conversion and the reassociated half product reproduce all 1,584 RGB words in the factorization (1,056 discovery, 528 held-out). This is a choice among independently enumerated arithmetic orders of the retained factors, not fitted coefficients. Edge controls include 140 fractional coverage points, signed shifts and non-diagonal transformations. The preserved negative-mode counterexample establishes that foreground uses absolute SDF mode rather than the background shadow mode convention.

## Execution contract

Let h mean nearest binary16 rounding, f nearest binary32. Distance, normal and field opacity are explicitly resolved half state; UV and footprint are Float32. Coverage is the saturated Float32 ratio. Both refractive shifts use half inverse heights, a half square root of t(2-t), and fused half final subtraction. Normal rotation, displacement and tap UV use Float32 FMA. Three positive taps and four negative taps follow Float32 increments of one third, with swapped aberration direction components. RGB divides by max(sample alpha, half word 0x068e) before accumulation. Accumulate weighted lanes with Float32 FMA and half narrowing at each step, and alpha with half addition. Alpha is narrowed after Float32 field-opacity, one-seventh, coverage and sum multiplication. Apply the Float32 fused edge ramp/mix and narrow attenuation. The final RGB expression is h(acc * h(h(channelWeight * EDR) * h(alpha * attenuation))), with half channel weights [0.5, 0x3555, 0.5]. The final alpha is h(alpha * attenuation). See the independent Python replay, not this prose, for precise intermediate roundings.

The Rust method BindingWordsV1::evaluate_native_foreground and JS nativeFiniteForeground opt-in use the existing binding and half sampler. WGSL separately implements raw-bound and normalized consumers. The default continuous route remains unchanged. The explicit finite state does not materialize native geometry or source captures. Physical Apple M2 WebGPU: 112 cases, 100,408 exact output words on each route (nonfallback adapter); independent Rust and JS each replay all 103,136 representative native words. No tolerance was enlarged.

## Closure boundary

Bounded evidence only. General curves, all SDF modes, BGRA8 and other source formats, exceptional arithmetic, runtime producer/resource identity, native blending/display, the original Pass 09 blended key and authoritative G14G instruction/descriptor semantics remain unresolved. The independently replayed numeric order is not a universal instruction proof. LG-SR-NATIVE remains open (zero of eleven full body relations proved). No baseline operation status is promoted by this evidence.


### Portable fused accumulation correction

Hosted SwiftShader run 47706882744 / job 146263340000 differed by one
green half word on both bound and normalized paths for spatial/held2-6
point 251. Independent CPU interventions reproduce that discrepancy from
separate multiply/add at the third tap (Float32 weight 0x3f2aaaac, half
source 14389, accumulator 12602; fused-then-half 14365, separate-then-half
14364). The native expected final word is 12665, not 12664.
The known fractional tap coefficients permit an explicit exact 96-bit
dyadic accumulator at 2^-49, rounded to Float32 and then half. The
portable WGSL path uses that helper instead of implementation-dependent
fma contraction. A direct 8,193-input mathematical GPU witness and
100,408-word physical Apple foreground replay pass exactly. Retained
counterexample and earlier source-layer receipts are unchanged. This
does not establish authoritative executed native instruction semantics.

### Pass 19 strengthening: encoded BGRA8 sources

98 independently repeated owned BGRA8Unorm cases (196 native draws)
qualify 100,352 exact foreground output words (63,488 discovery and
36,864 held out). Reuse the Pass 12 integer encoded sampler and the
existing ordered dyadic accumulation; the output is unblended
RGBA16Float, not the original blended BGRA10_XR pipeline. Independently
resolved fractional coverage, nontrivial affine normals and signed
refraction are included. Python, Rust, JS and both physical Apple
WGSL bound/normalized paths match exactly. The half-source and Pass 18
refraction regressions were repeated on the strengthened shader.
Evidence: `evidence/qualification/native-optical-bgra-v1/foreground/`.
