# V33 — independently rasterized finite UIKit track

The WebGPU raster evaluator uses the recovered V29 mesh and the native
Float32 projection multiply-add. Both interpolants and quad derivatives
are generated at the actual raster attachment size. All 1,068,800
admitted Float32 lanes match the four native diagnostics. The V28 and
V32 pipeline then regenerates the capture mip levels and all three SDF
draws, matching all 1,667,200 final root words. Native diagnostic raster
data are comparison-only; no recorded interpolants, fields, or optical
pixels enter the rendering path.

The remaining explicit inputs are the capture allocation, copy bounds,
geometry scissor, and track material binding. This is the finite
isolated SDF route, not the full mounted control or proof of strict
continuous-resolution parity.
