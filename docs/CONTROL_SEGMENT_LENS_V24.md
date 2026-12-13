# V24 — generated derivative coverage and joined resting thumb

The circle AIR operation is evaluated on the actual 16-vertex capsule
mesh with fragment quad derivatives. The authored Metal diagnostic
captures interpolants, length and derivatives directly. In a quad
straddling a straight-to-circular join, helper lanes can carry
extrapolated coordinates of a neighboring primitive; a per-pixel CPU
distance derivative did not reproduce those joins. The browser
implementation uses rasterized triangle interpolants, sqrt(dot),
fwidth, the native minimum 0.0001 and native saturate operator.

In a hardware Chrome WebGPU session (Apple vendor, Metal 3, no fallback)
RGBA16Float attachment conversion disagreed at 232 mask words.
Explicit pack2x16float and an R32Uint attachment reproduce all 312,600
mask words exactly. These are generated from mesh coordinates, not
captured coverage or cached output. The browser then calls V23 with
the current source attachment and generated mask; all 1,250,400
final attachment words match the isolated native outputs. The fixture
contains unchanged surrounding pixels as well as the actual draw.
The raw native inputs and reference output hashes remain in V22/V23.

This is an opt-in finite attachment route, not a continuous optical
renderer. Hardware-specific derivative semantics outside the three
qualified native geometries and other devices are not claimed. The
active/held and label/tail routes, automatic track appearance and
mounted renderer remain unqualified.
