# Native control evidence | 25F80 Apple M2

receipt.json retains 23 usable owned-window probe runs (701 observations). ControlProbe.swift is the final probe revision; earlier runs used earlier observation scheduling. The observations retain the native graph, presentation geometry, callback counters, menu window alpha and target scheme. profiles.json holds the selected measured normal-size graph scalars, matrices and median empirical timing knots; timing-fit.json evaluates the aggregate curves against retained raw observations. The fit is in-sample and includes scheduling uncertainty.

ButtonBindingProbe.swift and bindings.json retain the twelve separate owned button encoder traces, each with its central 264-byte binding and full joined records. The actual foreground matrices come from each captured graph. MenuBindingProbe.swift and unjoined-menu.json retain the negative result: zero joined menu records. That negative live-popup result is retained. The later same-input native menu replays recover and qualify the active shader operand family, not a direct WindowServer join. Attempted direct synthetic slider drags did not change the value; their traces are retained separately as negative evidence.

See docs/NATIVE_CONTROLS.md for implementation decisions and limits. Research records are not shipped in the private runtime packages.


## Oracle refinement

oracle/ retains original evidence and probes at the pinned Oracle commit. MenuReplayProbe.swift and menu-replays.json retain eight same-input native SwiftUI-host replays (176 joined records, 72 264-byte records); menu-replay-words.txt supports independent Rust exact comparison of active lanes. MenuHeldoutProbe.m and menu-heldout.txt contain ten new actual AppKit controls. ThumbProbe.swift and ThumbSamples.swift retain the cacheDisplay capture and sampling procedure; thumb-*-samples.json stores converted logical RGB samples, thumb-fit.json records the bounded Gaussian fit. The CARenderer offscreen thumb capture was zero and is not used. DragProbe.swift and drag-pid.json retain 136 additional process-targeted drag observations with unchanged native bound values. These synthetic-event traces alone do not qualify native direct drag. See the documentation for exact provenance and host assumptions.

## Native slider cell tracking

AppKitCellProbe.m and AppKitCellGeometryProbe.m exercise startTrackingAt, continueTracking, and stopTracking in owned AppKit cells. The two JSON receipts contain eight successful active/key runs in both schemes, centered and four-point-offset grabs, rest and fully grown thumb travel. The geometry receipt includes measured down/up logical dimensions at nominal run-loop waits through 0.48 s. slider-tracking-words.txt is a compact transcription for independent Rust tests. These are actual native cell results, not full OS pointer-dispatch traces; timing interpolation and scale extension remain bounded.

## Extended interaction captures

The interaction directory retains ten gzip-compressed owned-window traces and their five Swift probes. Run python3 interaction/extract.py to regenerate witnesses.json from that directory's raw traces; lift-words.txt is the compact Rust test input for the 120 press/release samples. The graph-derived slider lift material and independent phase curves are finite fits, not recovered private springs or exact shader bindings. See docs/NATIVE_CONTROLS.md for numerical errors and explicit host policies.
