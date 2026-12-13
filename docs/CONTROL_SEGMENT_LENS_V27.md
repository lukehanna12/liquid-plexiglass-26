# V27 — UIKit track descriptor from native luma callback

The actual CABackdropLayer delegate is UISDFBackdropView, with
backdropLayer:didChangeLuma: forwarding to the glass group. An owned
process logs and forwards the native notification. Three independent
natural callbacks (red, .4 gray, .7 gray) and twelve controlled
notifications through the original UIKit implementation establish the
observed 32-level target lattice: floor(notification*32), clamped to
31, divided by 31. It is not the SwiftUI observer's 1/32 lattice.

The active descriptor uses the prior material arithmetic with the
UIKit target and the explicit resolved branch. Dark fill's Float32
multiply uses Float32(5/14) and a separate rounded add; both are
required at 13/31. Active shadow opacity is .4 dark/.5 light; SDR
shadow opacity .08. Light raw shadow uses the native piecewise
descriptor. The 15 observed descriptors match exactly, and the
resolved writer regenerates all 15 independent V19 native 264-byte
blocks (3,960 bytes). Subdued intermediate luminance is fail-closed:
only the two endpoint witnesses are qualified. Branch transitions and
real-scene notification production are not claimed.

The raw callbacks, method inspection, and controlled native inputs
are retained in optical-v27. Code bytes and disassembly are not
distributed. Native synthetic notifications are a separate witness
from natural delivery, not a screenshot fit.
