#!/usr/bin/env python3
"""Replay owned native constituent observations; do not infer pixel equivalence."""
import base64
import collections
import gzip
import hashlib
import json
from pathlib import Path
import struct

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT / "evidence/qualification/control-constituents-v1"
def load(name):
    with gzip.open(BASE / (name + ".json.gz"), "rt") as f:
        return json.load(f)
def sha(b):
    return hashlib.sha256(b).hexdigest()
manifest = json.loads((BASE / "manifest.json").read_text())
for name, digest in manifest["files"].items():
    assert sha((ROOT / name).read_bytes()) == digest, name
pairs = load("paired-frames")
assert len(pairs) == 108
for r in pairs:
    a, b = r["trace"], r["baseline"]
    assert a["hashes"] == b["hashes"] and len(a["hashes"]) == 3
    assert a["hashes"][-1] == r["targetHash"]
    assert not any(a[k] for k in ("active", "key", "visible"))
rows = load("interventions")
assert len(rows) == 12
assert {(r["trace"]["dark"], r["trace"]["intervention"]) for r in rows} == {(d, i) for d in (False, True) for i in range(-1, 5)}
# Resource writer order is reverse of compositor consumer order.
expected = {
    -1: [(69, 0x2a06), (69, 0x2e46), (180, 0x2e46)],
    0: [(69, 0x2a06), (69, 0x2e46), (180, 0x3400)],
    1: [(69, 0x2a06), (69, 0x3400), (180, 0x2e46)],
    2: [(69, 0x3400), (69, 0x2e46), (180, 0x2e46)],
    3: [(69, 0x2a06), (180, 0x2e46)],
    4: [(69, 0x2e46), (180, 0x2e46)],
}
joins = 0
for r in rows:
    a, b = r["trace"], r["baseline"]
    assert a["hashes"] == b["hashes"] and len(a["hashes"]) == 3
    assert sha(base64.b64decode(r["target"], validate=True)) == a["hashes"][-1]
    for frame in (1, 2):
        current = -1
        events = []
        for e in r["events"]:
            if e["event"] == "frame":
                current = e["index"]
            elif current == frame:
                events.append(e)
        result, ids = [], []
        for e in events:
            if e["event"] != "snapshot" or e["texture"]["id"] == 1:
                continue
            enc, tex = e["enc"], e["texture"]
            assert tex["format"] == 115 and tex["label"].endswith("ImageOffscreen")
            writer = [x for x in events if x.get("enc") == enc and x["event"] == "pipeline"]
            assert any(x["label"].endswith("TcimA2Xhfcu_Isup") for x in writer)
            scissor = next(x["rect"] for x in events if x.get("enc") == enc and x["event"] == "scissor")
            assert scissor[:2] == [0, 0] and scissor[3] == 6
            data = base64.b64decode(r["snapshots"][e["file"]], validate=True)
            w, h = e["width"], e["height"]
            assert len(data) == w * h * 8
            # Only writer's scissor, never allocator padding or uninitialized bytes.
            alpha = collections.Counter(struct.unpack_from("<H", data, (y*w+x)*8+6)[0]
                for y in range(6) for x in range(scissor[2]))
            word, count = alpha.most_common(1)[0]
            assert count > 0.5 * 6 * scissor[2]
            result.append((scissor[2], word)); ids.append(tex["id"])
        assert result == expected[a["intervention"]], (a, frame, result)
        consumed = []
        pipeline = {}
        for e in events:
            if e["event"] == "pipeline":
                pipeline[e["enc"]] = e["label"]
            if (e["event"] == "texture" and e.get("index") == 3 and e.get("stage") == "fragment"
                and e["texture"]["id"] in ids and pipeline.get(e["enc"], "").endswith(("TmuaA2Xhfcu_Isrc_IsrcM1", "PRGhAXm_A2Xghfc"))):
                consumed.append(e["texture"]["id"])
        assert consumed == ids[::-1], (a, frame, consumed, ids)
        joins += len(ids)
graphs = load("owned-graphs")
assert len(graphs) == 53
n = 0
for name, rs in graphs.items():
    assert rs[0]["kind"] == "header" and rs[-1]["kind"] == "done", name
    assert rs[0]["device"] == "Apple M2" and "25F80" in rs[0]["os"]
    for r in rs[1:-1]:
        assert r["kind"] == "sample"
        n += 1
        status = r["status"]
        assert status["key"] == (r["mode"] == "active"), (name, status)
assert n == 948, n
wrappers = load("wrapper-activity")
assert set(wrappers) == {"wrapper-"+c+"-"+m for c in ("light","dark") for m in ("active","inactive")}
for name, rs in wrappers.items():
    active = name.endswith("-active")
    assert rs[0]["kind"] == "header" and rs[-1]["kind"] == "done"
    assert [r["level"] for r in rs[1:-1]] == [0, .125, .5, .875, 1]
    faces = set()
    for r in rs[1:-1]:
        assert r["wrapped"] and r["status"]["visible"] and r["status"]["key"] == active
        f = next(f for l in r["graph"] for f in l["filters"] if f["type"] == "glassBackground")
        q = f["scalars"]
        assert q["inputBlurRadius"] == (4/3 if active else 2)
        assert q["inputSDRHoldingToneEnabled"] == int(active)
        assert next(l["opacity"] for l in r["graph"] if l["path"] == "0/1/0/1/2") == int(active)
        if not active:
            for k in ("inputOuterRefractionAmount","inputOuterRefractionHeight","inputRefractionOpacity","inputShadowOpacity","inputShadowRadius","inputSDRShadowOpacity"):
                assert q[k] == 0, (name,k,q[k])
        else:
            assert q["inputOuterRefractionAmount"] > 0 and q["inputShadowOpacity"] > 0
        faces.add((q["inputFaceColorMatrixWhite"], q["inputFaceColorMatrixBlack"],
            tuple(f["colors"]["inputFaceColorMatrixFillColor"]["components"])))
    assert len(faces) > 1, name
physical = json.loads((BASE / "physical-gpu.json").read_text())
assert physical["native"] and physical["adapter"]["vendor"] == "apple"
assert physical["adapter"]["architecture"] == "metal-3" and not physical["adapter"]["isFallbackAdapter"]
assert physical["frames"] == 40 and physical["channels"] == 1920 and physical["maxAbsoluteError"] <= 2e-4
for name, digest in physical["sourceSHA256"].items():
    archived = "benchmarks/baselines/control-constituent-successor/web-native-controls.mjs.reviewed" if name == "web/native-controls.mjs" else name
    if name=="web/control-gpu.mjs": archived="benchmarks/baselines/turnkey-fidelity-successor/web-control-gpu.mjs.prior"
    if name=="web/air-optics.mjs": archived="benchmarks/baselines/control-lift-portal-v1-successor/web-air-optics.mjs.prior"
    assert sha((ROOT / archived).read_bytes()) == digest, name
print(json.dumps({"pairedCases": len(pairs), "frameHashPairs": 3*(len(pairs)+len(rows)),
    "causalInterventions": len(rows), "writerConsumerJoins": joins, "graphSamples": n, "graphFiles": len(graphs), "wrapperActivitySamples": 20}, sort_keys=True))
