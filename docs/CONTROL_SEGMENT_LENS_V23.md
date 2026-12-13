# V23: joined finite resting thumb pipeline

V19-V22 are now joined: from the initial native track attachment, the
implementation produces the quarter-rate four-tap source, narrow blur,
G14G half destination matrix, clamped sampled capsule and source-over
composition. The filtered source is computed, not loaded from a fixture.
The three V22 isolated native cases exactly reproduce their filtered
atlas defined rectangles and all 1,250,400 final root words.

Capture dimensions, native narrow offsets and derivative coverage remain
explicit. The three cases are paired same-run captures; the narrow offset
is read from the uniform, not derived from the resulting pixels. The
downsample's final guard column differs between the narrow and wide
cases and is represented by its actual draw size. The tests reject
undersized capture geometry and coverage outside the submitted shape.

This is finite isolated resting selection parity for the qualified
G14G cases, not resolution-independent closure, active/held composition,
label rendering or a complete mounted UIKit control. The production
package and DoFinances integration are unchanged.
