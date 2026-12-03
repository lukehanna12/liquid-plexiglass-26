# Mosaic | Adaptive clock-text tint

Mosaic is an opt-in authored material extension to Liquid Plexiglass 26, calibrated against the Round 02 user comparison study and ported from the deployed DoFinances shader at commit `f1f4fcc212afec8a4c263a13d2e9c06fc84581b0`. It is not an Apple-native tint operator. Native Clear, Regular, clock geometry, refraction, bleed, highlights and compositing are not changed by enabling this extension.

## Interface

```js
import {
  evaluateMosaic, sampleMosaicBackdrop, loadMosaicShader, createMosaicEvaluator
} from "@dofinances/liquid-plexiglass-26/extensions/materials/mosaic";

const backdrop = sampleMosaicBackdrop([0, 0, 300, 60], (point, lod) => {
  // Sample the host's existing filtered optical source at logical point, LOD 3.
  return [0.24, 0.32, 0.42];
});
const point = {
  base: [0.24, 0.32, 0.42], distance: -0.21, normal: [0.70710678, -0.70710678],
  edgeWidth: 0.75, size: 53, tint: [0.13, 0.23, 0.85, 0.8],
  strength: 0.75, gain: 0, backdrop
};
const rgb = evaluateMosaic(point);
const gpu = await createMosaicEvaluator();
try { const [sameMaterial] = await gpu.evaluate([point]); } finally { gpu.dispose(); }
```

The hierarchy also exposes `extensions.materials.mosaic` through the explicit extension entry. The native root does not expose or import Mosaic.

Rust: enable `extension-materials-mosaic` and use
`liquid_plexiglass_26::extensions::materials::mosaic::{MosaicPoint, evaluate, backdrop_weights, sample_backdrop, probe_positions}`. The Rust operands have the same logical units and field meanings; strength and gain are explicit. Both CPU evaluators validate inputs. The browser compute evaluator additionally rejects unrepresentable f32 transport and excessive batches, can accept a caller-owned device, and never destroys a caller-owned device.

### Integrating into an existing render pass

Use `await loadMosaicShader()` in a browser (or read the exported `mosaicShaderURL` in a filesystem-based host). Concatenate the returned binding-free WGSL with the host shader. Private functions are prefixed to avoid collisions. Compute `mosaicBackdropWeights` once per glyph from nine RGB samples using `mosaicProbe(i)` in the glyph rectangle at mip LOD 3. The weights are dark, light, mixed. Pass the same filtered source as the untinted clock path, not a post-composited screenshot.

```wgsl
let color = mosaicTint(
    base, untinted, signedDistance, normal, pointScale, derivativeWidth,
    vec4<f32>(tintRGB, alpha * strength), actualPresentedFontSize,
    backdropWeights, interactionGain
);
```

Here `base` is the refracted and edge-bleed combined native clock body before the +.25 gradient/vibrancy stage, and `untinted` is the exact host neutral color including interaction gain. Signed distance and derivative width are in the same units; pointScale converts those units to logical points. For CPU/point-compute inputs use logical units directly. `mosaicNeutral` is a convenience reconstruction of the site's neutral gradient and highlight using logical operands. Passing the original neutral value explicitly is recommended for an existing compositor. Composite the returned RGB with the existing independent glyph coverage once. Do not apply a second edge mask or multiply glyph opacity by tint alpha.

## Model

The implementation preserves the full site calibration, with seventeen candidate recipes and their nonzero coefficients:

| Logical font size | Value 0 | Value .5 | Value 1 |
|---:|---|---|---|
| 10 | 03 | 11 | 15 / 17 cool interpolation |
| 31.5 | softened 26 / 25 / 13 | 17 | 17 / 30; indigo light-backdrop attenuation |
| 53 | 13 / 17 / 30 | 19 / 29 / 09 | 09 deep blue/purple; 26 warm/pink; 27 yellow/green; cyan blend |
| 74.5 | 14 | 03 highlight structure + 09 body luminance | 25 / 29 / 26 |
| 96 | 16 / 17 | 16 | 29/26 light; 27/19/09 dark; 28 mixed cool/cyan; 25 other mixed |

Scale and value interpolation use smoothstep and preserve the exact knot formulas. Hue uses smooth circular opponent angle masks, fading at low chroma; it is not a categorical switch. Near-white returns continuously to native, with pure white, zero alpha and zero strength exact identity. Partial alpha/strength blend the full-strength tinted material with native. Interaction gain retains the site's .075 gain per unit with dark-body protection. Each candidate is evaluated at most once per point.

The nine backdrop probes are at x=.16,.50,.84 and y=.20,.50,.80; classification uses mean luminance and population standard deviation with the original smooth thresholds. Backdrop variation is a continuous partition of unity. Geometry, coverage, output color conversion and source sampling remain existing host responsibilities. No extra render pass or textures are necessary in a fragment integration. The optional batch compute API is intended for numerical point evaluation and not an additional mandatory frame pass.

## Qualification

Evidence is classified separately as authored, with exact upstream source excerpt and reviewed runtime blobs pinned. JS and Rust use binary64 arithmetic plus the same binary16 conversion boundaries; WGSL uses f32 with explicit pack/unpack binary16. Quantization can cause small numerical deviations. No claim of independently validated visual optimality at every RGB, scale or strength, or of native equivalence. The fit was performed at full strength, light gain None, and approximate scale positions. Out-of-range sizes clamp the calibration continuously; output density never changes the logical scale. The production website remains its own host; Mosaic does not silently alter or redeploy it.
