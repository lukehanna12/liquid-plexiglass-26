# V36 — independently generated held displacement and corner coverage

Forty held field cases across eight native geometries independently
generate their mesh, raster interpolants, normal and coverage operands,
and displacement profile in WebGPU, using three isolated render passes
to prevent changes in backend contraction. The native G14G final
profile instruction stream multiplies the half magnitude by half
coverage first, then multiplies the rotated normal. The half normal
transform also preserves the specified signed-zero sum. The resulting
1,233,840 defined pre-storage half words are exact. Thirty-four
lossless native attachments (1,063,344 defined words) are directly exact;
six lossy native attachments retain the explicit device-specific
storage boundary. No portable lossy codec or compression policy is
claimed, and no native field data is used in the renderer.

The recovered held content-corner mesh and independently rasterized
circle coverage also match all native mask words in three cases and
produce all 327,680 final corner-composited words exactly.

The field evaluator is an explicit finite route, not an automatic
continuous-resolution renderer. The native Metal diagnostic sources
and profile instruction extraction are retained locally and the
authored replay sources are included. The remaining lifted source
warps, foreground/background assembly, and automatic mount remain open.
