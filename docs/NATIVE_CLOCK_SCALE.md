# Native clock scale | 25F80 / Apple M2

The exact direct-native geometry path requires the installed system font to shape the requested text at the actual logical point size. The host emits only that requested run, original curves, native placements, optical-size value, and glyph identities; no font file, table, glyph atlas or complete outline set is shipped. The portable renderer must not reuse a different-size run, scale a previously produced optical texture, or infer a different glass material from the font size.

## Native evidence

The owned LoginUIKit.LUI2GlassTextView graph was read twice at 20 sizes from 8 to 240 points, both appearances (80 cases). The ordered backdrop / output / element / gradient / key-fill graph has two observed variants. Both sets of exact graph inputs repeat; case-to-variant assignment in the short-settle trials does not. A separate process with explicit application, window and view appearance, 350 ms settlement, and a verified effective appearance for each of 20 sizes in each scheme produces the same settled graph in all 40 cases. The alternate is exposed only as an explicit observed graph, not an inferred font-size, scheme or contrast selection. In particular, the 64-point capture margin, 0.25 backdrop scale, content distance endpoints -24 and 1, blur, bleed, refraction, holding tone and highlight operands are unchanged across the settled size controls. The observed content scale 2 describes Retina producer sampling, not the portable logical geometry or output density.

The installed SFNS fvar/avar axis metadata and aggregate gvar tuple region headers are retained without glyph data. At default width and grade, the optical variation regions have only the negative optical peak -1. The native optical size range is 17 to 96 with default 28, and the negative avar map is nonlinear. Both native regular and medium controls demonstrate non-affine geometry changes below 28, despite shape-stable measured letter contours above that size. Native advances continue to vary above 28. The 19.8178-point See Projects regular witness has up to 0.3386839679 point control error after fitting a 63-point outline to its exact current bounding box.

The 63 all-glyph interpolation controls (21 point sizes by three fixed native weights) cover 8,775,207 raw control-point comparisons, with zero path topology changes in comparable outlines. Maximum all-glyph normalized error is 0.001073632 em; the individual site-letter/numeral subset is at most 0.0000101761 em. Separate full shaped regular text host runs (42 requests) verify the normalized direct path and raw nonzero two-master path, including actual shaped positions: maximum error 0.000376128 em for the shaped clock numerals and less than 0.000006 em for the two site words. The latter is a bounded model, not exact CoreText rounding. The website's authored CSS weight 550 is not covered by those shaped-run controls.

## Public interface

The default host invocation emits CoreGraphics winding-normalized controls. Exact shape transport checks that the host run matches the requested size; it does not interpolate or guess the native optical axis.

    printf 'See Projects' | swift docs/native/clock-font.swift 19.8178

    const plan = clockGlassPlan(run, 19.8178, "settled");
    // plan.glyphs: original current-size controls
    // plan.profile: exact graph numeric inputs and Float32 vibrancy matrix words

Rust: clock_font::clock_glass_plan with the explicitly host-resolved optical-size value and ClockGlassVariant. All graph scalars are logical, except explicitly labeled native producer observations. Variant selection is host-resolved. Native matrix operators have explicit source coverage, sampled and destination premultiplied colors, clamp and hue policy. nativeClockGlassVibrancyQuery can be passed to the existing WebGPU appearance evaluator; nativeClockGlassVibrantLayer and the Rust counterpart use the independent continuous operator. The first graph's absent clamp and absent hue flag are not inferred.

The optional continuous master path uses *raw* native nonzero outline controls at 17 and 28 points with identical native glyph IDs. Use the host --raw flag for these masters; normalized winding may change topology. Current-size glyph positions and resolved optical size are supplied separately by the host. prepareClockOpticalMasters constructs an immutable normalized base/delta model; clockOpticalPaths projects only its original controls, not an optical texture or sampled field. A host must resolve the true nonzero fill boundary before evaluating SDFs where raw contours overlap. Reject unsupported fallback fonts, mismatched identities and incompatible topology; use a direct native run for exact geometry. The .001-point resolved-axis consistency check is a portable input guard, not a claimed universal CoreText fractional rounding law.

## Remaining clock-specific boundaries

This pass does not establish the private alternate-graph selector; the exact native content-SDF producer, its packed derivative/coverage and overlap handling, the automatic live backdrop and blur mip producer, the 256-byte clock binding's live program/ABI identity, gradient interpolation packing, key/fill graph-to-AIR parameter projection, native half/fast-math and final compositor/display equivalence. Existing exact retained operator bodies and matching-scalar binding evidence remain unmodified. The public interface deliberately exposes captured graph words without inventing a complete native clock glass renderer. Native lock-screen use of arbitrary text, interactive glow and CSS weight 550 are not established by the clock-numeral view. Full closure and site migration therefore remain gated on the missing evidence.

## Reproduction

See evidence/qualification/native-clock-scale/ for the two graph receipts, explicit-appearance receipts, source probes, metadata and interpolation receipts. Run node native/verify-clock-scale.mjs on 25F80 arm64 to repeat the shaped host path check; no font bytes are persisted. Portable tests independently check both graph profiles, axis arithmetic, exact current-size guards and master input rejection in Rust and JS. The WebGPU appearance check exercises both measured matrix variants with explicitly supplied operands, not native compositor identity.
