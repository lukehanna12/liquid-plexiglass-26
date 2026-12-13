# V32 — finite UIKit track optical composition

The V28 source producer and the new finite track arithmetic reproduce
all three SDF draws, in native submission order, against four gated
Catalyst cases on 25F80/G14G: wide RTL light, narrow dark, narrow light,
and subdued. All 1,667,200 final root attachment words match. The input
root is used to regenerate both source mip levels, whose hashes also
match. The rasterized interpolants and their quad derivatives remain
explicit native diagnostic operands, not captured colors or fields.

Two independent precision issues were closed: the argument to the
half log2 instruction must be rounded to half after the float FMA
before sampling, and helper-lane derivatives are computed using the
actual interpolant derivative (e.g. 1.0000152587890625 rather than
an assumed 1). The latter accounts for the last four edge pixels.
The exact three-draw native replay, authored diagnostic shaders,
and the portable arithmetic were independently exercised. No
native shader bytecode is distributed in the package.

This qualifies the finite track optical arithmetic with the actual
raster operands. It is not yet an independently rasterized,
continuous-resolution mounted control. Active highlights, final
portal composition and lifted-state assembly remain separate.
