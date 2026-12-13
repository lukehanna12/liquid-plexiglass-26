# V34 — independently evaluated active track highlights

The recovered 4x4 mesh is split into curved end and rectangular center
draws. The two resolved native highlight material families generate the
consumed prefix, matrix, clamp and key/fill lanes. Other native binding
lanes are not claimed as reconstructed.

The curved field is evaluated with explicit GPU arithmetic and native
half rounding on interpolants and helper-lane coordinates generated at
the actual raster size. A separate compute dispatch preserves the
arithmetic needed by the native field: the otherwise identical fused
fragment route left six output words different. The rectangular field
and its derivative are rasterized directly. The resolved field and
depth derivative feed the independently qualified finite key/fill and
vibrancy operators. No recorded fields or output-derived corrections
enter the renderer.

The three active attachments (wide, narrow dark, narrow light) match
all 1,250,400 output words, with generated highlight binding lanes
also matching the consumed native lanes. The V33 browser regression
remains exact. The dark pre-highlight attachment is a native SDF-only
replay of the same full-capture material binding, not a mismatched
separate gated capture. The fixture inputs are explicit pre-highlight
root attachments, not final colors.

This is a finite isolated highlight qualification, not mounted
continuous-resolution qualification.
