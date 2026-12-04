# Native observation and dependency closure

Target: macOS 26.5.1 / 25F80 / Apple M2 / G14G. Program baseline
936ababa373de668715eb2c0b51d098665565010. Immutable operation baseline remains
f214de60e0316c9af867fc9b0f5dfd3e224f3c04.

## Worklist

- `evidence/native-closure-matrix.json` is a prerequisite-first ordering of
  the ledger (153 current operations, 116 baseline IDs, 355 edges at pass 01).
- `evidence/native-pass-ownership.json` maps the original 35-pass program
  scopes to all IDs. The earliest specifically assigned pass owns each
  operation; later listed passes are integration/revisit owners. Passes 34/35
  are global sweeps, not proof substitutes. A pass may test resolved inputs
  before upstream closure. It must not claim the unresolved producer.
- Each row includes current status, original baseline membership, exact
  limitation/proof scope, evidence references, prerequisite IDs, measurement
  domain, test-domain reference and an explicit falsifier. Family-level
  falsifier predicates are specialized by the operation's exact limitation.
- Update the ledger and explicit owner mapping first on real discoveries;
  regenerate with `python3 native/observation/closure_matrix.py --write`.
  The verifier rejects stale rows, cycles, missing evidence domains and owners.
  The immutable denominator, source-provenance and release gates remain
  unchanged.

## Observation envelope v1

An owned-process fixture has a deterministic identity, SHA-256 of canonical
sorted compact JSON of the requested state, separate from process-local
event/resource labels and run-specific timestamps. Each replicate stores
actual device identification, actual read-back state, raw numeric words in
explicit byte order, and its output. Never fill absent fields with inferred
native values: frameID and nativeResourceID are null for the compute fixture.
Labels identify only resources we own and bind ourselves, not native Glass
pipeline IDs. GPU timestamps are actual public command-buffer start/end;
they are not presentation time or debugger latency.

The executable sampler adapter is an instrumented derivative of the existing
Oracle public Metal probe, with exact source/texture readback comparison,
public texture dimension/format readback, command status, local resource
labels and completed GPU command-buffer times. The independent Python
reference is copied unmodified from Oracle. The historical expected words
are independently bound to the vendored Oracle witness, not generated from
the new capture. The source is compiled locally, not downloaded/executed
from an untrusted host. No private API, system process attachment, image
fit or display capture is involved.

Run from a fresh checkout on the target with a caller-owned temporary directory:

```sh
work=$(mktemp -d)
clang -fobjc-arc -framework Foundation -framework Metal \
  native/observation/OracleSampler.m -o "$work/probe"
PYTHONDONTWRITEBYTECODE=1 python3 native/observation/observe.py \
  --binary "$work/probe" --capture "$work/sampler.json.gz"
# Preserve unique evidence before removing only the owned temporary directory.
```

Portable replay: `python3 native/observation/observe.py`.
Mutation controls: `python3 -m unittest discover -s native/observation -p 'test_*.py'`.
A new adapter must supply actual causal joins, exact source identity,
requested and actual state, typed raw words, independent replay and
negative controls. The sampler's finite six cases (including singleton
axes) are reused heldouts, not a new discovery/heldout split. Later discovery
and heldout case identities must be assigned before measuring.

## Capability boundaries and Oracle handoff

`evidence/qualification/owned-observation/capabilities.json` distinguishes
live verified, retained finite, unestablished and blocked domains. Do not
retry or route around the blocked fractional-scale active-window analysis
or denied private helper inspection. Actual native event, source texture,
private descriptor, GPU program, and active-display causal lineage remain
distinct from owned compute and mounted model-layer observations.

`evidence/qualification/owned-observation/oracle-frontier.json` identifies
upstream Oracle db696c3a43f0d1284103e4059c1cfe01ef7ca484, its five additional
claims, exact evidence paths/hashes and current open proof requirements.
The vendored 9ba14d6e18442cd2b833a64a2983d9783f38d8aa snapshot remains pinned.
Upstream claims are not silently admitted to the LP26 evidence crosswalk.
The nonvacuous foreground native-only result is not AIR equivalence; owned
CARenderer inert headroom is not active-display EDR; static writer census
does not establish public reachability.

Pass 02: numeric-cpu and numeric-transport. Start with the two matrix rows
and their evidence links, the exact raw Float32/Float64 words in existing
native-spring-state, native-spring-batch, native-material-vector and
native-color-resolution receipts, and the observation verifier above.
Compare independent exact rational/bit-level references against native
words with signed zero, cancellation, ties, subnormals, overflow and
nonfinite rejection. Do not infer FPCR or global GPU modes from this
fixture. No baseline uncertainty is eliminated by this infrastructure pass.
