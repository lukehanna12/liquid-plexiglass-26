# Offscreen native filter input observations

Run from repository root on the exact native target, after preparing the capture fixtures:

```sh
mkdir -p benchmark-output/offscreen-inputs
swiftc -O evidence/qualification/offscreen-inputs/probe.swift -o benchmark-output/offscreen-inputs/probe
benchmark-output/offscreen-inputs/probe benchmark-output/capture benchmark-output/offscreen-inputs
```

This diagnostic observes filter inputs of an owned layer tree only. It does not attach to another process or capture desktop pixels. The face inputs change between observations even though lens geometry is fixed. The recorded black and white scalar inputs cannot substitute for native packed half matrix rows. No production material changes are justified by these observations alone. The static scalar matches do not establish equivalent shader output.
