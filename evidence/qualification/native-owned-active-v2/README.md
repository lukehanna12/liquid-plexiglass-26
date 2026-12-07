# Reproduction

Source-bound final captures. Build each source with the native Swift compiler
and its Info.plist under a separate normal .app bundle:

    swiftc OwnedActiveEventProbe.swift -o OwnedActiveEventProbe.app/Contents/MacOS/OwnedActiveEventProbe
    cp OwnedActiveEventProbe.Info.plist OwnedActiveEventProbe.app/Contents/Info.plist

Repeat for the other two probes (matching app, source, and executable names).
Use normal LaunchServices `open -W -n` on the owned bundle. Record to a fresh
scratch directory. No global event injection. Active focus trials require
their actual state gate to pass. Do not suppress other windows or change
access settings to obtain evidence. Manually participating input is optional;
the diagnostic records only its own delivered events.

Direct event probe arguments following `--args`: optional `--active`,
optional `--held`, optional `--unfocused` (default focused), then
`--output <path>`. Inactive launches used `open -W -n -g`.
Button probe arguments following `--args`: `regular` or `clear`,
`dark` or `light`, `active` or `inactive`, `focused` or `unfocused`,
optional `held`, `vary`, `no-events`, then `output <path>`.
Use twice-per-configuration independent processes and retain rejected runs.
Manual probe uses an ordinary application event loop with no constructed
events; request voluntary input only within its owned window.

`receipt.json` binds final source and compressed raw records.
`physical-gpu.json` is the measured projected renderer result, not an actual
native framebuffer capture. `residual-review.json` retains rejected
arithmetic hypotheses. Exploratory earlier captures do not enter the counts.
