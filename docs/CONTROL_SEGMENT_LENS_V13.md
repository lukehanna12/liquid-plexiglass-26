# UIKit segmented lens V13 — authored SDF geometry and displacement

The native generic specialization uses linear no-perspective texcoord0A
interpolants. A diagnostic fragment attached to the actual retained native
vertex function captures these Float32 inputs. For example the first
original pixel receives x=-57.499977111816406 rather than ideal -57.5.
An independent authored Metal fragment implements the AIR supercircle,
half distance casts, radial normal mixture and half renormalization,
using the actual vertex route, not guessed analytic pixel centers.
The authored geometry and fused selector-65 displacement profile each
match all 348,480 words of eleven independent native specializations:
the original cold and warm cases, unequal-width dark RTL holdout and
wide light holdout. This is an authored shader proof with native vertex
inputs, not a claim of portable GPU or CPU precision.

The wide native straight-region draw uses A2Xghfc (op20, image65, blend3)
instead of TdgdA2Xhfcu_Irsd. Its difference from the unblended reference
in the two narrow-profile cases is exclusively signed zero (4,794 words).
The older generic cold encoder54 retains 1,337 nonzero residual words
and 1,860 signed-zero words. All other captured defined regions agree
with the native live field. The remaining generic cold-path residual,
automatic raster interpolation, exact portable arithmetic and full
mounted composition remain open. No default renderer change.

Sources: original retained AIR helpers at lines 9122–9230, 9231–9298,
9299–9368, 6917–6991 of fixed_frag_lph_cph.ll, and the actual native
geometry bindings. The locally archived full captures include original
and independently authored shader outputs and native interpolants.
Compact regression fixtures retain the defined scissor only.
