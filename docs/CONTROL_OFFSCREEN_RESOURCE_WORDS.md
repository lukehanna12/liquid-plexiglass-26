# Off-screen control resource contents

Follow-up to CONTROL_OFFSCREEN_PROVIDER_LINEAGE.md, same macOS 26.5.1 (25F80)/M2 target and hidden owned-window boundary. The existing compositor tracer's already implemented stored-attachment snapshot route was enabled, without changing its source. No screen or external process capture.

92 readbacks / 6,203,392 half words across 20 cases. All 60 output hashes (including 20 initial sentinel frames) match the original uninstrumented run; the two stored final targets match their corresponding independently read target hashes in every case.

## Glass
For all ten glass cases, the pre-glass target is the same uniform word throughout. Each mip resource's two stored levels contains exactly that word throughout: 204,800 half words, zero differences. All 60 glass draws join to the previously stored mip texture by object identity. For a given source level, both mip hashes are identical across all five glass variants. Clear, Regular, Prominent, wrapped switch and wrapped segment therefore share these finite uniform-input results despite different capture bounds/content, optical coefficients and final consumers. The capture includes uninitialized/poison padding; only the observed source-matching pixel count is reported, not a full capture-to-mip word equivalence. Patterned source, valid capture rectangle and generalized filtering remain open.

## Slider
Three separate ImageOffscreen attachments are stored per rendered frame and later sampled by the resting slider target draws. The three resource contents are bit-identical across both settled frames and both background levels. All three are joined to their consumer draws by same-frame object identities, with 28 recorded consumer joins. This separates the finite intrinsic slider intermediate resources from the surrounding backdrop. It does not by itself establish which private provider produced each mask, or the shadow/lift law, or a portable shader implementation.

The verifier checks source/consumer order, stored attachment identity, dimensions, final target hashes and uniform mip words, and rejects a deliberately corrupted mip word. No change to the existing renderer, package or certification classifications. Readbacks are research-only, not production assets. Reproduction uses the prior build command with Snapshot.swift instead of Probe.swift and mode snapshot.
