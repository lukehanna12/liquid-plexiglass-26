# Control provider mutation v3

Target: macOS 26.5.1 (25F80), Apple M2, owned hidden hosting views and explicit CARenderer targets. This extends the fixed-graph schedule v2 with actual graph interventions; it does not establish the active display selector or a general cache key.

## Evidence

80 traced / 80 independent baseline runs; 5,120 frame records, 2,560 paired comparisons, 2,554 identical hashes. The six differing frames belong to two dynamic glass-toggle selection arms; these remain adverse evidence, not an assertion of either instrumentation interference or native repeatability. All 40 prospective dark-condition holdouts match their independent baselines. 1,417 auxiliary writer/consumer joins.

Five routes: Regular, Clear and Prominent buttons, glass-toggle and glass-segmented wrapper. Light arms compare no change, backdrop replacement, size change, and label or selection change at frame 3 or 12, restoring eight frames later. Dark holdouts change size or translation, with frozen, jumped, slow, or sparse caller-clock/draw schedules. Actual graph updates, draws, resource identities and hashes are retained.

## Causal findings

- Width changes can reset eligibility; when changed after promotion, the mutation draw can still use the sampled MASK provider with a newly written auxiliary resource, followed by SDF on the next actual draw. Restore can similarly write on the mutation draw before the fallback.
- On the .2 s dense Regular route, early change at frame 3 gives SDF through 7, MASK 8–11, SDF 12–15, MASK 16 onward. Late change at 12 gives MASK on 12, SDF 13–16, MASK 17–20, SDF 21–24, MASK 25 onward.
- Backdrop and label/selection-only mutations do not reset the observed provider in these arms; the dynamic selection adverse frames limit output claims.
- Translation resets four of the five routes even without meaningful SDF-element dimension change. Glass-segment translation instead preserves the provider and rewrites its auxiliary at frames 12 and 20. Exact resource identity alone is insufficient to infer a cache hit.
- Clock and actual redraw schedule jointly constrain fallback: frozen and slow dense clocks can sustain fallback, whereas a .34 s next actual draw or sparse .4/.6 s intervals can preserve the sampled provider. Hence the fixed-graph clock rule must not be treated as a universal mutation rule.

## Next experiments

Disentangle translation phase, absolute transform, and per-route auxiliary invalidation; measure post-mutation eligibility against actual draws and the native resource producer independently. Establish display-active transfer, including toolbar and popup paths, before integrating a universal automatic optical selection. Existing portable defaults remain unchanged for this selector.

Replay: `PYTHONDONTWRITEBYTECODE=1 python3 native/control-provider-mutation-v3/verify.py`. Raw traces, sources and receipt: `evidence/qualification/control-provider-mutation-v3/`.
