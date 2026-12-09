# Actual control geometry writers and explicit shape equivalence

Target macOS 26.5.1 (25F80), Apple M2. Owned invisible SwiftUI host, prohibited activation, CARenderer into owned texture; unchanged public Metal encoder tracer. No display capture or private buffer contents. Two instrumented runs and a separate uninstrumented baseline per case, ten renderer frames, explicit 0.5-second clock increments, retained layer graphs and native frame hashes. No mathematical inference from framebuffer appearance.

## Shape discrimination

18 cases include five actual control routes, explicit capsules and rectangles, and a no-control negative. The three predeclared matched-dimension comparisons produce identical entire stored auxiliary texture bytes, dimensions, writer draw counts/programs and scissor in both independent runs:
- 74.5 x 24 regular button and explicit radius-6 rounded rectangle;
- 78.5 x 28 large button and capsule;
- 54 x 24 glass-wrapped switch and capsule.

At 74.5 x 24, changing explicit radius from 0 to 3 to 6 to 12 changes the auxiliary resource, despite identical reported layer bounds and public cornerRadius=0. Radius 12 equals the explicit capsule; radius 6 equals the regular button, and differs from the capsule. This is a finite equivalence experiment, not an inference that a private SwiftUI object or internal radius field must be identical.

16/17 glass routes use indexed draws of 24 and 30 indices in TimgA2Xhfcu_Iscd then TimgA2Xhfcu_Irsd; the 40 x 40 radius-20 case uses one 6-index Iscd draw. Both observed programs use VfxU10Xh, no bound source textures, overwrite without blending, and bind distinct fragment and vertex buffers/offsets as recorded. The auxiliary resource is stored before slot-4 consumption in the alternate glass program. Across both traces: 34 resources, 204 consumer joins, 180/180 frame hashes match the independent uninstrumented baseline. The no-control case creates no such resource. A corrupted consumer ID is rejected.

## Five discrete button sizes

A further 15 pairs cover three styles (Regular/Clear/Prominent) at each of mini/small/regular/large/extra-large. The preexisting package radius law is [4,5,6,14,18] at heights [13,20,24,28,36], clamped by half width. Actual widths are obtained exclusively from the mounted control's layer bounds before the explicit shape is created; no output-dependent parameter selection. Three titles vary the widths across the pairs. The explicit independent shape uses the predeclared radius. All 15 pairs reproduce the complete native auxiliary resource exactly in both runs; 30 cases, 60 resources, 360 consumer joins, 300/300 frame hashes match the corresponding independent uninstrumented runs. This is direct finite qualification of the existing radius law, not a new change to that law. One mini Clear pair has a different scissor ([0,0,128,64] versus [0,0,101,61]) despite identical stored geometry and draw counts; preserved as a distinct execution-path counterexample. Other pairs match those metadata. No arbitrary-width, active/pressed, or hidden private geometry operand equivalence is inferred.

Reproduce with the retained WriterSweep.swift or ButtonPairs.swift, compiling with -Onone, the existing Trace.h bridging header and unchanged compiled Trace.m. Args: output directory, trace or baseline, 0.005, 0.1, 0.5, linear. Run in separate fresh directories/processes. Verifiers check retained evidence; they do not automatically import a rerun. No raster assets in production. Exact control-writer private vertex/fragment operand values and independent mathematical assembly remain open.
