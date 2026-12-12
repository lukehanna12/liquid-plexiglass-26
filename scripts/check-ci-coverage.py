"""Fail closed if the optimization loses a pre-existing workflow command,
matrix coordinate, artifact, environment or mandatory release dependency.

The pinned input is the successful Pass 29 workflow, not a generated list of
current tests. This checker intentionally accepts only the explicitly reviewed
scheduling changes in this pass. Additional work can be added without changing
the baseline. No results or runner caches are used as proof of execution.
"""
from collections import Counter
from pathlib import Path
import hashlib, re, json

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "evidence/optimization/ci-execution-session/quality.before.yml"
CURRENT = ROOT / "evidence/optimization/ci-execution-session/quality.unpacked.yml"

def jobs(path):
    header, tail = path.read_text().split("jobs:\n", 1)
    pieces = re.split(r"(?m)^  ([a-z][a-z0-9-]+):\n", tail)
    assert not pieces[0] and len(set(pieces[1::2])) == len(pieces[1::2])
    return header, dict(zip(pieces[1::2], pieces[2::2]))

def steps(body):
    return [s.strip() for s in re.split(r"(?m)(?=^      - )", body.split("    steps:\n", 1)[1]) if s.strip()]

def runs(body):
    return [s.splitlines()[0][len("- run: "):] for s in steps(body) if s.startswith("- run: ")]

def uploads(body):
    return Counter(s for s in steps(body) if s.startswith("- uses: actions/upload-artifact@"))

def groups(body):
    return re.search(r"(?m)^        group: \[([^\]]+)\]", body).group(1).split(", ")

def needs(body):
    return set(re.search(r"(?m)^    needs: \[([^\]]+)\]", body).group(1).split(", "))

OPT_ENV = '    env:\n      LP_CI_GPU_SESSION: "1"\n'
COLD_ENV = '\n        env:\n          LP_CI_GPU_SESSION: "0"'
SPLIT = {"geometry-specialization": "geometry",
         "window-numeric-appearance": "window-numeric",
         "feedback-container-transfer": "feedback-container",
         "adaptive-feedback-active": "adaptive-feedback"}
LANES = {"portable", "portable-evidence-geometry", "portable-evidence-numeric",
         "portable-rust", "portable-all-features", "portable-release-build"}
assert hashlib.sha256(BASE.read_bytes()).hexdigest() == "328cae769668c8efcc6c4e217c6d348cc7e140223ebda633d404e62d27adca77"
head, old = jobs(BASE)
newhead, new = jobs(CURRENT)
assert head == newhead
assert set(old) <= set(new)
assert LANES <= set(new)
setup = "npm ci --ignore-scripts"
# Compare all original portable commands with their full literal arguments,
# including package consumers, optimized release build and benchmark.
want = Counter(c for c in runs(old["portable"]) if c != setup)
got = Counter(c for k in LANES for c in runs(new[k]) if c != setup)
for extra in ["python3 scripts/fixtures.py prepare", "python3 scripts/check-ci-coverage.py"]:
    assert got[extra] >= 1
    got[extra] -= 1
# The exact historical cross-stage verifier hashes its own source and the
# predecessor API aggregator. Execute it on the pinned historical tree.
historical_cross_stage = "PYTHONDONTWRITEBYTECODE=1 python3 native/cross-stage-v1/verify.py"
pinned_cross_stage = "PYTHONDONTWRITEBYTECODE=1 python3 scripts/verify-historical-pass35.py --cross-stage"
assert got[pinned_cross_stage] == 1 and got[historical_cross_stage] == 0
logical_got = got.copy()
logical_got[historical_cross_stage] += logical_got.pop(pinned_cross_stage)
historical_structural = "PYTHONDONTWRITEBYTECODE=1 python3 native/observation/cross_stage_audit.py"
pinned_structural = "PYTHONDONTWRITEBYTECODE=1 python3 scripts/verify-historical-pass35.py --structural"
assert got[pinned_structural] == 1 and got[historical_structural] == 0
logical_got[historical_structural] += logical_got.pop(pinned_structural)
assert all(logical_got[c] >= n for c,n in want.items()), want-logical_got
assert got["node scripts/check-control-solid-menu-browser.mjs"]==1
assert got["LP_UI_BACKEND=gpu node scripts/check-control-solid-menu-browser.mjs"]==1
assert got["LP_UI_BACKEND=gpu node scripts/check-control-render-performance-browser.mjs"]==1
assert uploads(old["portable"]) == sum((uploads(new[k]) for k in LANES), Counter())
# Restore the one-to-one logical group assignment of each original WebGPU
# command. The only permitted condition changes are the four declared splits.
before = old["webgpu"]
after = new["webgpu"]
assert set(groups(after)) == set(groups(before)) | set(SPLIT)
def normalized_webgpu(body):
    out = []
    for s in steps(body):
        if s in ("- run: node scripts/native-shell-v1-gpu-check.mjs\n        if: matrix.group == 'shell'", "- run: node scripts/native-shell-v2-gpu-check.mjs\n        if: matrix.group == 'shell'"):
            continue
        if s in ("- run: node scripts/portable-fragment-gpu-check.mjs\n        if: matrix.group == 'shell'", "- run: node scripts/opaque-rgb-gpu-check.mjs\n        if: matrix.group == 'shell'"):
            continue
        if s == "- run: node scripts/native-display-edr-v1-gpu-check.mjs\n        if: matrix.group == 'window-numeric'":
            continue
        if s in ("- run: node scripts/native-display-present-v1-gpu-check.mjs\n        if: matrix.group == 'window-numeric'", "- run: node scripts/native-cross-stage-v1-gpu-check.mjs\n        if: matrix.group == 'window-numeric'"):
            continue
        if s == "- run: node scripts/native-output-boundary-v1-gpu-check.mjs\n        if: matrix.group == 'window-numeric'":
            continue
        if s == "- run: node scripts/ci-gpu-session-check.mjs\n        if: matrix.group == 'window-numeric-appearance'" + COLD_ENV:
            continue
        s = s.removesuffix(COLD_ENV)
        for k,v in SPLIT.items():
            s = s.replace("matrix.group == '"+k+"'", "matrix.group == '"+v+"'")
        out.append(s)
    return Counter(out)
assert normalized_webgpu(before) == normalized_webgpu(after)
assert steps(after).count("- run: node scripts/portable-fragment-gpu-check.mjs\n        if: matrix.group == 'shell'")==1
assert steps(after).count("- run: node scripts/opaque-rgb-gpu-check.mjs\n        if: matrix.group == 'shell'")==1
assert runs(after).count("node scripts/ci-gpu-session-check.mjs")==1
assert runs(after).count("node scripts/native-shell-v1-gpu-check.mjs")==1
assert got["python3 native/shell-v1/verify.py"]==1
assert runs(after).count("node scripts/native-shell-v2-gpu-check.mjs")==1
assert got["python3 native/shell-v2/verify.py"]==1
assert runs(after).count("node scripts/native-output-boundary-v1-gpu-check.mjs")==1
assert steps(after).count("- run: node scripts/native-output-boundary-v1-gpu-check.mjs\n        if: matrix.group == 'window-numeric'")==1
assert got["PYTHONDONTWRITEBYTECODE=1 python3 native/output-boundary-v1/verify.py"]==1

assert steps(after).count("- run: node scripts/native-display-edr-v1-gpu-check.mjs\n        if: matrix.group == 'window-numeric'")==1
assert got["PYTHONDONTWRITEBYTECODE=1 python3 native/display-edr-v1/verify.py"]==1
assert steps(after).count("- run: node scripts/native-display-present-v1-gpu-check.mjs\n        if: matrix.group == 'window-numeric'")==1
assert got["PYTHONDONTWRITEBYTECODE=1 python3 native/display-present-v1/verify.py"]==1
assert steps(after).count("- run: node scripts/native-cross-stage-v1-gpu-check.mjs\n        if: matrix.group == 'window-numeric'")==1
assert logical_got[historical_cross_stage]==1
assert got["PYTHONDONTWRITEBYTECODE=1 python3 native/residual-discriminator-v1/verify.py"]==1
assert got["PYTHONDONTWRITEBYTECODE=1 python3 native/residual-discriminator-v1-supplement/verify.py"]==1
assert logical_got[historical_structural]==1
assert got["PYTHONDONTWRITEBYTECODE=1 python3 scripts/verify-historical-pass35.py"]==1
assert got["PYTHONDONTWRITEBYTECODE=1 python3 native/observation/final_audit.py"]==0

for s in steps(after):
    if "lossless-dispatch-check.mjs" in s or "npm run check:extensions:gpu" in s:
        assert s.endswith(COLD_ENV)
assert OPT_ENV in after
# Every other historical matrix and per-shard command, env, timeout and
# artifact remains byte-identical apart from explicit session enablement.
# Pass 29 strengthening: one additive per-shard GPU corpus, no removal or
# alteration of the original 10-shard control commands/artifacts.
CONTROL_INTEGRATION = '      - run: node scripts/native-control-integration-v1-gpu-check.mjs\n        env:\n          LP_CONTROL_SHARD: ${{ matrix.shard }}\n          LP_CONTROL_SHARDS: 10\n      - uses: actions/upload-artifact@v4\n        with:\n          name: native-control-integration-v1-webgpu-${{ matrix.shard }}\n          path: benchmark-output/native-control-integration-v1-gpu.json\n          if-no-files-found: error\n'
for k in old.keys() - {"portable", "webgpu", "qualify-private-release"}:
    candidate=new[k].replace(OPT_ENV,"")
    if k=="native-control-webgpu":
        assert candidate.count(CONTROL_INTEGRATION)==1
        candidate=candidate.replace(CONTROL_INTEGRATION,"")
    assert old[k].rstrip() == candidate.rstrip(), k
assert got["python3 native/control-integration-v1/verify.py"]==1
assert got["node scripts/native-control-integration-v1-parity.mjs"]==1

CONTROL_REPLAYS = ['control-motion-v2/verify.py', 'control-feedback-v3/verify.py', 'control-feedback-v3/parity.mjs', 'control-segment-motion-v4/verify.py', 'control-segment-motion-v4/parity.mjs', 'control-menu-v5/verify.py', 'control-menu-v5/parity.mjs', 'control-constituents-v1/verify.py', 'control-constituents-v1/parity.mjs', 'control-offscreen-provider-v1/verify.py', 'control-offscreen-resource-words-v1/verify.py', 'control-offscreen-state-lineage-v1/verify.py', 'control-offscreen-clock-provider-v1/verify.py', 'control-provider-schedule-v2/verify.py', 'control-provider-mutation-v3/verify.py', 'control-provider-active-v4/verify.py', 'control-slider-endpoint-blend-v2/verify.py', 'control-active-feedback-binding-v5/verify.mjs', 'control-solid-menu-v6/verify.py', 'control-writer-shape-lineage-v1/verify.py', 'control-button-shape-lineage-v1/verify.py', 'control-assembly-v1/verify.mjs', 'control-graph-scale-v1/verify.mjs', 'control-transformed-allocation-v2/verify.mjs', 'control-sampled-sdf-consumer-v1/verify.py', 'control-sampled-sdf-resource-replay-v1/verify.py', 'control-explicit-field-producer-v1/verify.py', 'control-specialized-geometry-v1/replay.mjs', 'control-geometry-arithmetic-v2/verify.mjs', 'control-geometry-gpu-v1/verify.py', 'control-uv-topology-v1/verify.py', 'control-compressed-mesh-v1/verify.mjs', 'control-sampled-optical-v1/verify.mjs', 'control-sampled-mip-foreground-v1/verify.mjs', 'control-sampled-composition-v1/verify.mjs', 'control-compressed-mesh-v1/optical.mjs', 'control-compressed-mesh-v1/lossless-optical.mjs', 'control-portable-mesh-v1/verify.mjs', 'control-storage-truncation-v1/verify.mjs', 'control-constant-storage-v1/verify.mjs']
CONTROL_LANES = ['portable-control-lineage', 'portable-control-geometry', 'portable-control-optics', 'portable-control-storage']
assert set(CONTROL_LANES) <= set(new)
control_runs = Counter(c for k in CONTROL_LANES for c in runs(new[k]))
assert control_runs == Counter(("PYTHONDONTWRITEBYTECODE=1 python3" if p.endswith(".py") else "node")+" native/"+p for p in CONTROL_REPLAYS)

# Preserve the final independent receipt verification and all existing gates.
old_final, new_final = old["qualify-private-release"], new["qualify-private-release"]
assert steps(old_final) == steps(new_final)
assert needs(new_final) == set(new) - {"qualify-private-release"}
assert needs(old_final) <= needs(new_final)
print(json.dumps({"baselineSHA256":hashlib.sha256(BASE.read_bytes()).hexdigest(),
                  "originalPortableCommands":sum(want.values()),"originalWebgpuGroups":len(groups(before)),
                  "currentWebgpuGroups":len(groups(after)),"unchangedJobDefinitions":len(old)-3,
                  "releaseDependencies":len(needs(new_final)),"coverage":"all original commands, matrix coordinates and release receipt checks preserved"},sort_keys=True))

# Validate the exact packed workflow generated from every checked matrix cell.
import subprocess, sys
subprocess.run([sys.executable,str(ROOT/"scripts/pack-ci-workflow.py"),"--check"],check=True)
