# UIKit segmented lens V3: explicit-hit model lifecycle

Enabled 48-point native UIKit glass free-sliding route, with V1's controlled
provider substitution. Native closest segment and mostly-inside results are
explicit inputs; the reducer does not claim native hit testing or disabled
segment behavior. Four independently executed unequal-width gesture sequences
supply 64 model checkpoints and nine native value-change actions.

Selected touch-down establishes the drag origin and lifts; movement integrates
the actual successive pointer deltas, changes the highlighted segment and
updates its lifted width and continuous center. Nonselected touch-down
highlights without lifting; outside nondrag movement retains the previous
highlight. Release selects the last highlight rather than the release point:
captured drags can commit outside, nondrags cannot. Cancel retains the
committed selection. Short lift/cancel/release retains the native minimum
0.22s hang. Taps on another segment lift on release. A subsequent tap while
the lens is already lifted retains the original timer and can retain the
previous width until unlift. A captured drag can outlive that timer; width
collapses to the committed selection's resting width while the center stays
at its drag position; subsequent movement lifts again.

The model reducer reproduces the native observed selection, highlight, drag
origin, lift flag, center and dimensions. Native callback delivery is
asynchronous; activate marks the committed selection action, not a claim
about native run-loop delivery. Programmatic selection is admitted only in
settled nontracking state; the native layout update is deferred, and its
settled result is tested separately. Timer deadlines are logical, not exact
run-loop firing times. Disabled-item tracking remains an adverse fixture.

Native animation block interception binds critical 0.25 response to the
lift dimensions and scalar progress, 0.2/.85 to drag center and 0.4/.85
to release and programmatic selection center. Unequal-width retarget
presentation and exact clock/snap behavior still require further evidence.
This is an additive model API and does not alter the default AppKit reducer
or render a fully reconstructed UIKit lens.

Native presentation-layer optics were captured separately. The controlled
progress setter changes opacityPair directly, but does not independently
retarget the other optical filters; the latter follow native transitions.
Model endpoints cannot be substituted for actual compositor presentation
operands. Full raw records are retained in the durable local checkpoint.

Evidence: evidence/qualification/control-segment-lens-v3/lifecycle.json and lifecycle.tsv.
