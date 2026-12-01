# Native control evidence | 25F80 Apple M2

receipt.json retains 23 usable owned-window probe runs (701 observations). ControlProbe.swift is the final probe revision; earlier runs used earlier observation scheduling. The observations retain the native graph, presentation geometry, callback counters, menu window alpha and target scheme. profiles.json holds the selected measured normal-size graph scalars, matrices and median empirical timing knots; timing-fit.json evaluates the aggregate curves against retained raw observations. The fit is in-sample and includes scheduling uncertainty.

ButtonBindingProbe.swift and bindings.json retain the twelve separate owned button encoder traces, each with its central 264-byte binding and full joined records. The actual foreground matrices come from each captured graph. MenuBindingProbe.swift and unjoined-menu.json retain the negative result: zero joined menu records. The menu optical profile is a documented projection, not a recovered native binding. Attempted direct synthetic slider drags did not change the value; their traces are retained separately as negative evidence.

See docs/NATIVE_CONTROLS.md for implementation decisions and limits. Research records are not shipped in the private runtime packages.
