# Held optical material composition

Both held materials are now evaluated from generated native meshes,
material bindings, actual raster interpolants and GPU-computed analytic
fields. Twelve native background/foreground replays across three lens
widths and both offscreen and root destinations match all **3,025,088**
attachment words, including every word outside the admitted optical draw.
All native vertex, index, projection and material bindings match.
The M2 Metal GPU supercircle contraction and half normal are significant:
the original CPU field candidate differed at a small number of edge pixels.

Native foreground captures contain undefined nonfinite padding; the test
zeroes those words only after recording a validity map and the evaluator
rejects any weighted sample tap that reaches undefined storage. Every
admitted tap passed this audit. The comparison oracle is the isolated
native material draw replay, not the later live attachment that also
contains rim/highlight draws. Full native lifted composition and mounting
remain separate qualification work.
