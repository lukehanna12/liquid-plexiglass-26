# Control constituent paint and menu viewport v6

Target: macOS 26.5.1 (25F80), Apple M2, owned native AppKit/SwiftUI views.
Parent: 112fdf7d13a86010c400009fcc922ae0f0f1c6d0.

## Causal slider paint transfer

Sixteen ordinary-control paired traces (slider, switch, segment, dropdown,
both schemes, active/hidden) preserve 192/192 independent uninstrumented
frame hashes. The standard active slider produces five offscreen track/fill
resources; the hidden route produces three. These are distinct from the
glass thumb provider. The ordinary switch, segment and dropdown observations
do not establish an equivalent offscreen resource route.

Thirty-four further slider pairs (102/102 frame hashes) vary size, width,
value, tint, orientation and state, with one-layer-at-a-time color substitution
and removal. Twenty-seven hidden slider opacity pairs (81/81 frame hashes)
independently vary layer opacity and graph alpha. The retained captures give
634 writer-to-fragment-texture-slot-3 resource joins. For the controlled
slider cases, reverse graph layer order, extent, resource identity and scissor
join 300 resource snapshots plus 158 opacity snapshots to their graph paints.
All 634 offscreen writers use the same two observed pipeline stages:
A2Xhfcu with a six-vertex draw, then TcimA2Xhfcu_Isup with a 48-index draw.
The stored scissor data contains 371,260 RGBA16F texels, of which 247,768
have their snapshot's modal word. Every snapshot also has nonmodal
texels, so recovering interior paint does not qualify the edge writer.
These program/geometry joins identify the separate frontier for a future
operand capture. No pixels are used to fit the model.

For the observed extended-sRGB graph RGBA, let c be decoded linear RGB,
a graph alpha, and o the layer opacity. The writer's modal interior RGBA16F
words are exactly the following, for all 458 snapshots (1,832 channels):

    q = half(round_up_at_half(f32(f32(o) * 255)) / 255)
    RGB = half(half(c * a) * q)
    A   = half(half(a) * q)

Here half is the existing nearest-even binary16 transport; opacity zero
after quantization produces no resource. Both unquantized opacity and a
single combined premultiplication miss held-out witnesses. The tiny observed
extended white (1.0000001192092896 in graph space) agrees with unit white at
all observed writer half words. The default accent is a native extended-sRGB
graph color, so its linear green is decoded from 0.4784314036369324, not
that encoded value itself. Explicit host accent values remain linear.

Ordinary JS and Rust slider track/fill rendering now prepares this paint
once per frame, retains all analytic geometry, evaluates coverage in logical
coordinates, and uses the existing CPU/GPU solid composition. It neither
rasterizes the paint nor quantizes the geometry or final sample coverage.
The observed static fill constituents are covered, not the unobserved
pressed overlay or all edge texels, storage compression, shadow, animation,
or final native compositing. This is a bounded native constituent law.

## Popup scroll viewport

392 attempted cases include both schemes, requested RTL/LTR, screen-edge
anchors, commands and selection menus, and 2–60 items. 680 captured native
view-tree checkpoints (274 clipped, 286 visible arrow glyph boxes) exactly
establish the standard-row document and viewport relation. The remainder
includes missing checkpoints during menu closure; no success is imputed.

For n standard rows, full document height is 24*n+10. Each visible scroll
slot is 24pt high. The clip has the popup width, and its height is popup
height minus the two independently present slots. Its document offset
is the native clip bounds origin. Up is visible iff offset > 0, and down
iff offset + clip height < full document height. In top-left coordinates,
the top slot precedes the clip; glyph bounds within either slot are
[floor((width-13)/2), 8, 13, 8]. No glyph mask was recovered.

The portable implementation accepts explicit host-resolved viewport geometry:
JS appKitGeometry {kind:"menu-rows", separators:[], origin, viewport:
{height,offset,up,down}}, Rust AppKitControlGeometry::MenuViewport. The
popup glass bounds, full row document, hit testing, highlight clip, and
mounted row visibility use the same geometry. Mounted origin is relative
to the control. Scrolled separators and inconsistent arrow states are
rejected, rather than inferred. The actual edge placement producer,
scroll dynamics, arrow glyphs and automatic selection scrolling remain
unresolved; the host supplies viewport and may use the exposed arrow boxes.
Prior unscrolled behavior is unchanged.

## Toolbar

Four of eight owned real-toolbar runs completed, yielding 28 settled graphs
across 2–5 items and active/inactive states, including a disabled three-item
toolbar. Four startup attempts did not acquire a window and are retained.
All measured 36pt pill insets, divider dimensions, omission adjacent to
selection, and selected/ancestor opacities agree. In particular, disabled
selection and dividers are opaque in the measured native graph, rather
than the previous .25. The normal 36pt toolbar now retains that opacity
in both implementations. Nonstandard sizes retain the prior projection.
The RTL-requested run had left-leading native physical order; the actual
native direction producer is unresolved and is not generalized from that
run. Existing explicit portable RTL behavior is unchanged.

A separate 24-frame real-toolbar owned offscreen experiment left its
target sentinel unchanged and produced no rendering draws. This negative
result does not qualify the toolbar glass shader, its paint transport, or
any native final-frame equality.

## Reproduction and bounds

All native graph/event/scissor captures, frame hashes, source probes, and
failure cases are retained in evidence/qualification/control-solid-menu-v6.
Replay with native/control-solid-menu-v6/verify.py. Ordinary JS and Rust
tests replay the independently observed paint words and viewport geometry;
the JS test also exercises highlight clipping and toolbar geometry.
The existing immutable capture optimization is retained. Its historical
exact-preservation test is evaluated against its archived reviewed source
for the deliberately revised layout and renderer paths; unchanged optical
binding/matrix tests still exercise current code. No visual fitting,
per-capture runtime lookup, or removal of prior gates was introduced.
