"""Reusable source-bound inventory validator. No global fidelity estimate."""
import hashlib
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
manifest = json.loads((ROOT / "evidence/native-operation-inventory.json").read_text())
assert manifest["schema"] == 1
bodies = {}
for b in manifest["bodies"]:
    data = (ROOT / b["path"]).read_bytes()
    if b.get("encoding") == "json-hex":
        value = json.loads(data)
        for key in b["jsonPath"]:
            value = value[key]
        data = bytes.fromhex(value)
    assert len(data) == b["bytes"] and hashlib.sha256(data).hexdigest() == b["sha256"]
    assert b["id"] not in bodies
    bodies[b["id"]] = data
ops = {r["id"]: r for r in manifest["operations"]}
assert len(ops) == len(manifest["operations"])
visiting, seen = set(), set()
def visit(key):
    assert key in ops and key not in visiting
    if key in seen:
        return
    visiting.add(key)
    row = ops[key]
    assert row["status"] in {"open", "instruction-derived", "bounded-native"}
    assert len(row["limitation"]) > 30
    if row["status"] != "open":
        body = bodies[row["body"]]
        assert row["ranges"] and row["checks"]
        for start, end in row["ranges"]:
            assert 0 <= start < end <= len(body) and start % 4 == end % 4 == 0
        for p in row["checks"]:
            assert (ROOT / p).is_file()
    for dep in row["dependencies"]:
        visit(dep)
    visiting.remove(key)
    seen.add(key)
for key in ops:
    visit(key)
print(json.dumps({"scope": manifest["scope"], "operations": len(ops),
                  "classes": dict(Counter(r["status"] for r in ops.values())),
                  "global_fidelity_estimate": None}))
