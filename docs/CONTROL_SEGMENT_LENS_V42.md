# Held highlight normalization closure
V40 contracted the binary16 normal dot product when calculating the
helper-lane depth derivative, but the actual key/fill calculation still
used separately rounded products. Applying the same contracted half dot
product in the held key/fill specialization resolves the seven residual
words in the half-point-position V41 warm foreground. No coordinate or
color adjustment, captured mask, or per-case correction is used.
All 28 V41 captures (4,870,416 words) and stage outputs (7,014,848 words)
now match exactly on the Apple hardware WebGPU adapter. The test no longer
filters the holdout. The historical V41 manifest and diagnostic remain
unchanged. V35 resting and V40 highlight regression tests pass.
This is resolved finite material-stage closure, not whole-frame lifted
qualification or continuous-resolution mounting.
