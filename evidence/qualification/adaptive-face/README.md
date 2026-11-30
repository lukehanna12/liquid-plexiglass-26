# Regular adaptive face input controls

Exact target: macOS 26.5.1 build 25F80, Apple M2. The probe mounts an owned SwiftUI Regular capsule over a controlled solid sRGB color, then renders the owned tree through CARenderer. Every geometry/color control is a fresh process. It does not attach to another process or capture the desktop.

The coarse series has 40 observations. The additional series have 132 observations, including held-out grayscale, exact 1/32 grayscale lattice, colored backgrounds and geometry-boundary cases. Every observation retains the complete numeric glassBackground filter inputs. The later probe also records the fill color components. The two probe sources and their SHA256 digests are retained.

The two conditional face regimes are reproduced within two float32 ULP on 14 independently specified lattice controls and two 60-point controls. At the measured 65-point controls the adaptive behavior is absent. The conditional operator is diagnostic and accepts brightness and fill polarity explicitly. It does not claim the general native backdrop brightness reducer, quantization, hysteresis, regime selection, exact float instruction order or packed half-matrix generation. The observed off-grid and color controls do not support assuming that input RGB is the native brightness scalar.

The original runtime material model is unchanged. A switch to adaptive rendering requires native packed matrix evidence and regression tests for every affected material and interaction subgroup.

Reproduce a single exact-target observation with:

```sh
swiftc -O evidence/qualification/adaptive-face/probe.swift -o /tmp/lp26-adaptive-face-probe
/tmp/lp26-adaptive-face-probe light 64 0.375
node --test tests/adaptive-face.test.mjs
```
