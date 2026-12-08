# Pass 30 | Native shell surfaces (bounded handoff)

Start: 781ac3b9b832c7c288f2af42c1a67285aa2306aa; target macOS 26.5.1 (25F80), Apple M2/G14G. The 116-operation immutable baseline, nine shell classifications and original Oracle obligations remain unchanged. This pass strengthens the admissible subset; it does not establish unrestricted native shell equivalence. No protected system process was attached to and no protected font files, user notification text, catalog titles or window pixels were collected.

## Results and integration

* Clock: 5,850 exact tab-free CoreText flush offsets, including 3,850 independent held-out controls. For positive width use f*(W-(A-T)); width zero returns zero. Preserve original host outlines and optical sizing. 4,550 excluded tab rows include 2,808 counterexamples (maximum discrepancy 86.79931640625 points); do not extend the formula to tabs/newlines. Optional tab-free metadata emitted by the existing host adapter; aligned plan remains explicit.
* Notifications: two controlled synthetic requests gave public AXGroup geometry candidates 344x57 and 344x104.5. Both settled at [1350,50] on the 1710x1107 screen, 13 samples each. CGWindowList exposed full-screen container geometry, not banner bounds. Explicit height feeds the existing layout; no inference of private content-sizing algorithm or scheduler.
* Apps: actual content panel 844x577 inside an AX outer 924x657 window; 40-point margin. 35 cell rectangles and two sections exactly reproduce seven columns, 804/7 step, independent nearest half-point column origins, width 115, height 92, row pitch 102, section gap 25. Fourteen category tabs have 8-point gaps; scroll thumb observed height 74, versus prior 72.5. New explicit-count grid feeds existing Apps slots. Host selection and RTL projection are not native selection/RTL proof. Previous foreground app restored.
* Dock: two identical public AX snapshots contain 39 items, including two narrow regions independently corroborated as separator subroles. Configured tile 46, largest realized width 43.15789794921875, separator width 19.4210205078125, maximum adjacent seam 0.0001220703125. No private size law inferred. Magnification disabled in observation; preferences unchanged. Explicit host rectangles support center routing.
* Widget: public WindowManager root available but no widget windows observed. Owned 164/344-point geometry and explicit widget variants strengthen the bounded profile; no actual larger widget geometry or selection claimed.
* Owned optical graph: 12 declared profiles, 60 independent owned observations plus 20 same-view declaration checkpoints (appearance changes, subdued toggles when applicable), 80 backdrop scale joins, 16 changed and restored geometry cases. All 4,720 filter fields match the retained profile graph, zero residuals. This is the owned view's observed graph, not actual system shell process or source/draw lineage.
* Public Rust/JS exports: resolved clock flush and aligned plan, resolved shell layout and hit test, resolved Apps grid. Existing defaults unchanged. Ordered host layers flow into the existing shell renderer and GPU optics; hit routing uses explicit half-open rectangles, not an AX-derived native hit mask. No new WGSL approximation or duplicate optical pipeline.
* Projection: 104 frames (96 basic, five grouped notification, three Apps grid), independent Rust/JS max 5.564784655298638e-8. Apple nonfallback Metal-3 WebGPU: 2,496 channels max 1.1920928955078125e-7, 576 explicit clock appearance queries max 3.20374966555903e-8 (288 actual requested host outline queries). No actual system pixel equivalence claimed. Raw probes, negative controls and SHA-bound receipts: evidence/qualification/native-shell-v1/.

## Coverage matrix

B = bounded native observation or arithmetic; E = explicit caller input; P = portable projection; U = unestablished. B does not denote full closure.

| Domain | Clock | Notification | Apps | Widget | Dock |
|---|---|---|---|---|---|
| Source/identity | E host text and outlines | B synthetic geometry candidates | B public AX roles | U actual windows absent | B AX roles/separators |
| Layout | B tab-free flush | B two endpoints; E height | B 35 cells, 2 sections; E counts | B prior small; E geometry | B crowded snapshot; E rectangles |
| Shape/mask | E original union; U native raster | E radius; U masks | E radius/slots; U symbols | E radius; U masks | E radius; U masks |
| State | E clock state | E group/phase | E selection | E style/subdued | E item/state |
| Event routing | U native events | P explicit regions; U gestures | P explicit regions; U gestures | P explicit regions | P AX rectangle routing; U native dispatch |
| Animation selection | U | U | U | U | U |
| Clock/interruption | U | U | U | U | U |
| Material | B retained explicit optics | B declared normal/subdued | B declared Apps | B declared widget/subdued | B declared Dock |
| Appearance transfer | E gradient/highlight | B owned scheme/subdued checkpoints | B owned scheme checkpoints | B owned scheme/subdued checkpoints | B owned scheme checkpoints |
| Source/feedback | E host source; U native | E host source; U native | E host source; U native | E host source; U native | E host source; U native |
| Order/composition | E union/mask projection | P explicit ordered layers | P selected slots | P explicit layer | P explicit layer |
| Pixel verification | B operator parity, U actual pixels | B projection parity, U actual pixels | B projection parity, U actual pixels | B projection parity, U actual pixels | B projection parity, U actual pixels |

## Remaining requirements and handoff

The actual protected shell producers are not established by public AX, retained Oracle fields, or owned declarations. Do not promote any of the nine bounded-native classifications. Automatic material selection, private clock state/shaping/fallback, content layout across arbitrary inputs, actual widget hierarchy, Dock magnification and resize, event ownership, timing/retargeting, source provenance and actual render graph/output remain unresolved. Existing geometry, SDF, material binding, event/transaction, numerical and source constraints from Passes 1–29 still apply. Passes 31–35 should consume these finite inputs without assuming that the underlying system producer is recovered; they are not begun here. The three Oracle obligations remain open.

Reproduce: python3 native/shell-v1/verify.py; node --test tests/native-shell-v1.test.mjs; cargo test --test native_shell_v1; node scripts/native-shell-v1-gpu-check.mjs (LP_NATIVE=1 and LP_CLOCK_HOST_RUN pointing to a freshly resolved requested string for physical verification). The canonical workflow adds evidence and GPU checks; existing matrix coordinates and release gates remain intact. Local development path /private/tmp/lp26-pass30-781ac3b is temporary and scheduled for removal after successful remote qualification; the restricted Pass 20 directory is outside this path. The final remote SHA, hosted run, distribution verification and cleanup must be reported from actual results, not inferred by this source document.
