# Passes 26–27: owned hover, interruption and actual optical draw qualification

Target: macOS build 25F80, Apple M2/G14G. The 116-operation baseline and its scope are unchanged. This continuation does not start Pass 28.

## Positive native hover

Six independently launched active/key/frontmost owned SwiftUI windows supplied discovery, held-out and matched noninteractive controls. The stationary pointer was observed through the public API; owned geometry was positioned and moved under it using normal window/layout APIs. No global pointer injection or authorization changes. A separate direct owned-window mouseMoved sequence varied interior, edge, outside, repeated and reentry positions. The 48 layout steps and 96 direct moves produced 222 ordered callbacks, including 180 exact coordinate fields and 12 duplicate/outside silent steps. The finite resolved window rectangle owns left/top and excludes right/bottom, expressed in AppKit coordinates as [x,x+w) and (y,y+h]. The SwiftUI local ordinate is y+h-v. Enter is active then enter, exit is exit then ended. Capsule corner points remain rectangular hover targets in these observations; this is not a private contour hit test.

138 backdrop snapshots have no changed scalar fields in the observed hover comparison. Interactive and static control callback behavior does not establish private focus/vector or hover-driven glass effects. Physical pointer movement, system dispatch, animation retarget and arbitration remain outside this evidence.

## Press, interruption, hit-test structure

Ten admitted fresh owned runs (one occluded run separately rejected and retained) provide 88 direct events, 120 settled snapshots and text matrix joins, 16 press-overlay joins, six action joins, 48 matched comparison snapshots and 220 earlier samples retained without claiming scheduler equivalence. Native enabled active Regular dark and Clear light buttons use bias +1/-1, alpha .95/1 and a press overlay with alpha .08. The overlay appears on down and reentry, disappears on drag outside or release. Plain button text opacity .75 occurs for both interactive and static glass backgrounds. The direct TapGesture glass controls do not establish a generic interaction producer.

Four interruption runs reproduce 92 settled snapshots, 32 pressed states and 12 actions. Disable while pressed cancels the action; direct Escape and temporary key loss to a separate owned window do not cancel the observed route. The observed direct space/return trials do not prove keyboard focus or activation; outside down followed by inside release does not activate. Disabled text endpoints .28/.30 observed. No claim of physical gesture, force, accessibility, simultaneous delivery, or general cancellation semantics.

The owned-process native AppKit hitTest body (95 instructions) and conversion helpers retain hidden-ancestor testing with an additional override flag, reverse child traversal, first nonnil selection and fallback flag. NSView and NSGlassEffectView dispatch to AppKit offset 0x187f6c; the SwiftUI hosting view uses its own thunk at 0x8795ec and an event-dependent branch. The actual native structures strengthen the existing finite hit witnesses, but do not establish all private flags, arbitrary transforms/contours, private SwiftUI view selection, or gesture ownership. The two broad operations remain bounded-native.

## Native optical handoff

The settled event-derived CA matrix words are independently reproduced by Rust and JavaScript. Their explicit Float32-to-half transport feeds the already qualified target QuartzCore fixed_frag_lph_cph probe, selector 43 (text) or 42 (overlay). 72 text cases, 16 overlay cases and 16 zero-alpha counterfactuals use deterministic authored finite coverage, clamp and source/destination textures. Both complete physical Apple M2 runs match exactly: 208 actual native draws, 104 distinct cases, 53,248 output half words, and 7,680 changed overlay-versus-counterfactual words. Independent Python arithmetic, production Rust, JavaScript and nonfallback Apple WebGPU all match every native output word.

This is a causal join from actual native button state to native layer words to explicit owned native shader execution, not an assertion that the compositor used the same selectors, coverage, textures or bindings in the original window. No same-draw WindowServer capture, unrestricted active face, private focus/vector or generic interactive glass producer is inferred. The event-hover and event-optics parents advance to bounded-native. No native-proof promotion or newly admitted operation.

## Reproduction

See the retained Swift sources, plists and compressed raw records in evidence/qualification/native-owned-hover-v3. The normal application bundle launches use the owned probes; discovery and held-out inputs are in the sources. Verify the complete raw-to-fixture transformation with `python3 native/interaction-v3/verify.py`. Generate the optical input cases with `python3 native/interaction-v3/qualify-optics.py --prepare <scratch-json>`, compile native/appearance-finite-v1/Probe.swift using swiftc, and run it twice with that input JSON and separate scratch output directories. The --capture option accepts the two output directories, macOS build and actual metallib SHA256; ordinary verification uses the retained compressed exact native readbacks. Run the two production tests and `LP_NATIVE=1 node scripts/native-owned-hover-v3-gpu.mjs` on the target. The hosted software WebGPU test independently runs the same event-to-matrix-to-shader path.

The new opt-in interfaces nativeOwnedHover, nativeOwnedPress and nativeActiveButtonFiniteMatrix (and Rust counterparts) take explicitly resolved geometry/event inputs. Existing defaults, continuous rendering and previous evidence remain unchanged.
