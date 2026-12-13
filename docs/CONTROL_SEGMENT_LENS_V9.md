# UIKit segmented lens V9 — held key/fill vibrancy composition

The V7 foreground replay excluded subsequent native TkfhBvcm draws. Two
independent owned native captures suppress only the key/fill draws on the
selected offscreen (320x64) or root (521x200) attachment. The native
pre-highlight attachments match the V7 foreground replays byte-for-byte,
498,720 half words in aggregate. The original native snapshots therefore
provide the exact post-highlight comparison, not an estimated destination.

The native Tkfh bindings expose the 20 half matrix columns at byte 96,
clamp=1, preserveHue=false, and key/fill parameters at byte 208.
Specializing generic fixed_frag_lph_cph with selector 66, blend 43 and the
captured mesh reproduces the 1,850 changed word locations but leaves 179
one-half-step RGB differences. This generic fused specialization is not
the exact precompiled Tkfh arithmetic. Separate selector-66 coverage
replay followed by the existing finite vibrancy evaluator reproduces
all 498,720 live words, including all 2,288 active channel words
(572 pixels). No pixel fitting or changed matrix coefficients.

The new JS/Rust explicit held highlight function binds this actual captured
matrix to the finite vibrancy evaluator with caller-supplied half coverage
and destination. All 572 active witnesses match in both backends.
The separate field-to-coverage comparison on resolved quads matches
2,224 of 2,256 compared channel words; max residual 0.00048828125;
348 unresolved boundary quads excluded explicitly. That is an adverse
witness, not full field or automatic highlight geometry closure. The
raw buffers, gates and native shader probes are in the durable local archive.
No mounted default or production changes.
