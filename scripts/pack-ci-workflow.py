#!/usr/bin/env python3
"""Deterministically pack the measured, coverage-checked workflow.

Every original matrix cell is expanded into one independently checked task
with its own fresh worktree and artifact namespace. Only runner/tool setup is
shared. The final release job waits for every packed lane.
"""
from pathlib import Path
from itertools import product
from collections import Counter
import argparse, hashlib, json, re

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "evidence/optimization/ci-execution-session"
UNPACKED = EVIDENCE / "quality.unpacked.yml"
OUTPUT = ROOT / ".github/workflows/quality.yml"
TIMINGS = EVIDENCE / "first-run-timings.json"

def parse():
    header, raw = UNPACKED.read_text().split("jobs:\n", 1)
    a = re.split(r"(?m)^  ([a-z][a-z0-9-]+):\n", raw)
    assert not a[0] and len(a[1::2]) == len(set(a[1::2]))
    return header, dict(zip(a[1::2], a[2::2]))

def steps(body):
    _, raw = body.split("    steps:\n", 1)
    return [s.rstrip() for s in re.split(r"(?m)(?=^      - )", raw) if s.strip()]

def matrix(body):
    prefix = body.split("    steps:\n", 1)[0]
    if "      matrix:\n" not in prefix:
        return [{}]
    raw = prefix.split("      matrix:\n", 1)[1]
    if raw.startswith("        include:\n"):
        out = []
        for line in raw.splitlines()[1:]:
            m = re.fullmatch(r"          - \{(.*)\}", line)
            assert m, line
            cell = {}
            for kv in m[1].split(", "):
                k, v = kv.split(": ", 1)
                cell[k] = json.loads(v) if v.startswith('"') or v.isdigit() else v
            out.append(cell)
        return out
    axes = {}
    for line in raw.splitlines():
        m = re.fullmatch(r"        (\w+): \[(.*)\]", line)
        assert m, line
        axes[m[1]] = [int(v) if v.isdigit() else v for v in m[2].split(", ")]
    return [dict(zip(axes, row)) for row in product(*axes.values())]

def render_cell(text, cell):
    def replace(m):
        expr = m[1].strip()
        if expr == "matrix.suite == 'strengthening' && '1' || '0'":
            return "1" if cell["suite"] == "strengthening" else "0"
        field = re.fullmatch(r"matrix\.(\w+)", expr)
        assert field and field[1] in cell, expr
        return str(cell[field[1]])
    return re.sub(r"\$\{\{(.*?)\}\}", replace, text)

def expand(name, body):
    gpu = "webgpu" in name
    raw = steps(body)
    common = raw[:4] if gpu else raw[:1]
    assert common[0] == "      - uses: actions/checkout@v4"
    if gpu:
        assert common[1] == "      - uses: actions/setup-node@v4\n        with:\n          node-version: 22"
        assert common[2] == "      - run: npm ci --ignore-scripts"
        assert common[3] == "      - run: npx playwright install --with-deps chromium"
        assert '      LP_CI_GPU_SESSION: "1"' in body
    for cell in matrix(body):
        label = name + (" (" + ", ".join(str(v) for v in cell.values() if v != "") + ")" if cell else "")
        slug = re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")
        selected = []
        for rawstep in raw[len(common):]:
            lines = rawstep.splitlines()
            cond = next((l for l in lines if l.startswith("        if: ")), None)
            if cond and cond != "        if: always()":
                m = re.fullmatch(r"        if: matrix\.(\w+) == (?:'(.*?)'|(\d+))", cond)
                assert m, cond
                if str(cell[m[1]]) != (m[2] if m[2] is not None else m[3]):
                    continue
                lines.remove(cond)
            step = "\n".join(line.rstrip() for line in render_cell("\n".join(lines), cell).splitlines())
            assert "$"+"{{" not in step, step
            selected.append(step)
        yield dict(name=label, slug=slug, gpu=gpu, steps=selected)

def pack(tasks, count, weights):
    lanes = [[] for _ in range(count)]
    load = [0] * count
    for task in sorted(tasks, key=lambda t: (-weights[t["name"]], t["name"])):
        i = min(range(count), key=lambda i: (load[i], i))
        lanes[i].append(task)
        load[i] += weights[task["name"]]
    assert all(lanes)
    return lanes, load

def expr(s):
    return "$" + "{{ " + s + " }}"

def task_steps(task, index):
    # No ignored output or source file is carried to another task. The only
    # shared state is the installed, lockfile-pinned node_modules and browser.
    slug = task["slug"]
    path = expr("runner.temp") + "/lp26-" + slug
    shellpath = '"$RUNNER_TEMP/lp26-' + slug + '"'
    prep = f"task_{index}_prepare"
    out = [
        "      - name: Prepare " + task["name"],
        "        id: " + prep,
        "        if: " + expr("!cancelled() && steps.shared_ready.outcome == 'success'"),
        "        run: |",
        "          git worktree add --detach " + shellpath + ' "$GITHUB_SHA"',
        '          test "$(git -C ' + shellpath + ' rev-parse HEAD)" = "$GITHUB_SHA"',
    ]
    if task["gpu"]:
        out.append('          ln -s "$GITHUB_WORKSPACE/node_modules" ' + shellpath + "/node_modules")
    previous = [prep]
    for n, original in enumerate(task["steps"]):
        lines = original.splitlines()
        is_run = lines[0].startswith("      - run: ")
        upload = lines[0].startswith("      - uses: actions/upload-artifact@")
        assert is_run or upload or lines[0].startswith("      - uses: dtolnay/rust-toolchain@"), original
        always = "        if: always()" in lines
        if always:
            lines.remove("        if: always()")
        step_id = f"task_{index}_step_{n}"
        # Explicit status function lets another independent task proceed after
        # failure, but no task step runs after failure of its own prerequisite.
        # Uploads that originally had always() keep that failure-path behavior.
        required = [prep] if always else previous
        guard = ("always()" if always else "!cancelled()") + "".join(
            f" && steps.{x}.outcome == 'success'" for x in required
        )
        # YAML block run content must remain immediately under run: |. Add
        # sibling keys after the block, before the next step.
        insert = 1
        if lines[0] == "      - run: |":
            while insert < len(lines) and lines[insert].startswith("          "):
                insert += 1
        extra = ["        id: " + step_id, "        if: " + expr(guard)]
        if is_run:
            extra.append("        working-directory: " + path)
        if upload:
            paths = [i for i,l in enumerate(lines) if l.startswith("          path: ")]
            assert len(paths) == 1, original
            k = paths[0]
            rel = lines[k].removeprefix("          path: ")
            assert re.fullmatch(r"[\w./-]+", rel) and not rel.startswith("/") and ".." not in rel.split("/")
            lines[k] = "          path: " + path + "/" + rel
        lines[insert:insert] = extra
        out.extend(lines)
        previous.append(step_id)
    out.extend([
        "      - name: Remove task worktree",
        "        if: " + expr("always() && steps." + prep + ".outcome == 'success'"),
        "        run: git worktree remove --force " + shellpath,
    ])
    return out

def build():
    header, jobs = parse()
    portable = {k:v for k,v in jobs.items() if k.startswith("portable")}
    tasks = [t for k,v in jobs.items() if "webgpu" in k or k.endswith("-evidence") for t in expand(k,v)]
    assert len({t["name"] for t in tasks}) == len(tasks) == 73
    assert len({t["slug"] for t in tasks}) == len(tasks)
    timing = json.loads(TIMINGS.read_text())
    assert timing["workflowRun"] == 47989957156 and timing["passedJobs"] == 80
    assert timing["sourceCommit"] == "8d45f4018a00c1db9eb1180b5cc2ad5bbc76b396"
    measured = {r["name"]:r["testSeconds"] for r in timing["tasks"]}
    assert set(measured) == {t["name"] for t in tasks}
    # Weight by observed execution rather than setup time; reserve five
    # seconds for fresh worktree/artifact overhead per task. No estimated
    # reduction from full device reuse is needed to prove coverage.
    weights = {k:max(1,v)+5 for k,v in measured.items()}
    gpu, gpu_load = pack([t for t in tasks if t["gpu"]],30,weights)
    cpu, cpu_load = pack([t for t in tasks if not t["gpu"]],3,weights)
    out = [header.rstrip(), "# Generated by scripts/pack-ci-workflow.py from quality.unpacked.yml and measured timings.", "jobs:"]
    names = []
    for k,v in portable.items():
        names.append(k)
        out.extend(["  "+k+":",v.rstrip(),""])
    for kind, lanes in (("evidence",cpu),("gpu",gpu)):
        for i,lane in enumerate(lanes):
            name = f"packed-{kind}-{i+1:02d}"
            names.append(name)
            out.extend(["  "+name+":","    runs-on: ubuntu-24.04","    timeout-minutes: 35"])
            if kind == "gpu":
                out.extend(["    env:",'      LP_CI_GPU_SESSION: "1"'])
            out.extend(["    steps:","      - uses: actions/checkout@v4"])
            if kind == "gpu":
                out.extend(["      - uses: actions/setup-node@v4","        with:","          node-version: 22","      - run: npm ci --ignore-scripts","      - run: npx playwright install --with-deps chromium || npx playwright install --with-deps chromium"])
            out.extend(["      - run: test \"$(git rev-parse HEAD)\" = \"$GITHUB_SHA\"","        id: shared_ready"])
            for n, task in enumerate(lane):
                out.extend(task_steps(task,n))
            out.append("")
    assert len(names) == 43
    final = jobs["qualify-private-release"]
    final = re.sub(r"(?m)^    needs: \[.*\]$", "    needs: [" + ", ".join(names) + "]", final, count=1)
    out.extend(["  qualify-private-release:", final.rstrip(),""])
    plan = {
        "sourceWorkflowSHA256": hashlib.sha256(UNPACKED.read_bytes()).hexdigest(),
        "tasks": len(tasks), "gpuLanes": len(gpu), "evidenceLanes": len(cpu),
        "portableLanes": len(portable), "finalLanes": 1,
        "lanes": [{"name":f"packed-{kind}-{i+1:02d}","weightSeconds":load[i],"tasks":[t["name"] for t in lane]} for kind,ls,load in (("evidence",cpu,cpu_load),("gpu",gpu,gpu_load)) for i,lane in enumerate(ls)],
    }
    assert Counter(t for l in plan["lanes"] for t in l["tasks"]) == Counter(t["name"] for t in tasks)
    return "\n".join(out),plan

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--check",action="store_true")
    args=p.parse_args()
    source,plan=build()
    report=EVIDENCE/"packed-plan.json"
    data=json.dumps(plan,indent=2)+"\n"
    if args.check:
        assert OUTPUT.read_text()==source,"Packed workflow is not the exact coverage-checked expansion"
        assert report.read_text()==data,"Packed lane plan differs from deterministic expansion"
    else:
        OUTPUT.write_text(source)
        report.write_text(data)
    print(json.dumps({k:v for k,v in plan.items() if k!="lanes"},sort_keys=True))
if __name__=="__main__":main()
