# Glass control evidence

Owned SwiftUI test windows on macOS 26.5.1, Apple M2. Nine runs retain 967
qualified key/active control observations (see witnesses.json for exact count).
The gzip JSONL files retain the original model/presentation layer graphs and
filter inputs; witnesses.json is a compact index. The Swift sources reproduce
the window probes. ToolbarProbeDark.swift and ToolbarProbe.swift are the
dark and light variants; create the output path before launching the app.

Colosseum macOS shell was used for native dyld_info exports and disassembly.
The SwiftUI framework UUID is 90F7FA24-A280-3E8A-A62D-148B11BFC28D.
The focused picker/switch disassembly and symbolized call targets identify
the SystemSegmentedControl / AppKitSegmentedControlAdaptor / SolariumToolbarPredicate /
ToolbarSegmentedControlGlassBehaviorModifier routes and PlatformSwitch.
The exact separately named macos-decompile utility was not exposed in the
connected catalog. Native disassembly did not establish a private spring law,
exact displacement field, or shader encoder join. See docs/NATIVE_CONTROLS.md
for bounded assumptions and runtime API.
