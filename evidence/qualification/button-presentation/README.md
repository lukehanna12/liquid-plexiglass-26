# Native button presentation and strict retest

Four fresh owned Regular-button processes compare event and no-event
controls in both appearances. Each has 13 observations per stage.
All 208 observations reproduce the expected text and press overlay
model and presentation matrices, with no animation keys on those
layers. The first post-delivery inspection in the two event runs
observed pressed endpoints at 8.22 ms (dark) and 7.56 ms (light),
and release endpoints at 6.87 ms and 5.40 ms. These are elapsed
inspection times after sendEvent returned, not measured end-to-end
latency, exact animation duration or display timing. Later samples
include RunLoop and inspection overhead.

No backdrop scalar changes occurred in these four processes. The
unchanged strict native interaction verifier independently passed all
seven cases and 36 observations. Earlier native variability remains
retained and must not be dismissed. This does not establish the
adaptive producer, actual pointer hover, or optical spring dynamics.

Reproduce with `python3 native/verify_interaction_timing.py` and
`python3 native/verify_interaction.py` on the exact target.
