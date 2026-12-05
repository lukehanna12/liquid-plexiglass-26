"""Build and verify the dependency-ordered closure worklist from the ledger."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "evidence/native-closure-matrix.json"


def read(path):
    return json.loads((ROOT / path).read_text())


def build():
    ledger = read("evidence/native-render-state-ledger.json")
    ownership = read("evidence/native-pass-ownership.json")
    scope = read(ledger["inputProviderScope"])
    if ownership["inputProviderScope"] != ledger["inputProviderScope"]:
        raise ValueError("Input-provider scope mismatch")
    capabilities = read("evidence/qualification/owned-observation/capabilities.json")
    frontier = read("evidence/qualification/owned-observation/oracle-frontier.json")
    ops = {r["id"]: r for r in ledger["operations"]}
    domains = {
        "public": "mounted-model", "source": "native-source-lineage",
        "numeric": "cpu-resolved", "geometry": "mounted-model",
        "container": "mounted-model", "material": "retained-private",
        "feedback": "native-source-lineage", "time": "cpu-resolved",
        "interaction": "native-event-source", "window": "active-window-analysis",
        "controls": "mounted-model", "shell": "retained-private",
        "optics": "native-gpu-semantics", "compositing": "native-source-lineage",
        "display": "active-display-lineage",
    }
    falsifiers = {
        "public": "Confirmed public readback differs from independently predicted resolved fields or branch.",
        "source": "Same-event native source/resource words, dimensions, selection or sampled values differ.",
        "numeric": "A discriminating operand produces a different native word, branch or rounding result.",
        "geometry": "A native path, descriptor operand, topology, bound or covered sample differs.",
        "container": "A native element identity, membership, union or material assignment differs.",
        "material": "A confirmed native selector, bound word, or produced scalar/matrix differs.",
        "feedback": "An actual reduction, notification ordering or resulting target differs on a causal source intervention.",
        "time": "An actual timestamp, typed state, recurrence word or terminal/retarget branch differs.",
        "interaction": "An actual owned event yields different routing, coordinates, state or optical operands.",
        "window": "A confirmed permitted native activation state selects a different parameter or transition.",
        "controls": "A mounted native control differs in layout, state, action, timing or bound words.",
        "shell": "An authorized native surface exposes a different metric, state, layout or material operand.",
        "optics": "A nonvacuous native executed sample, intermediate word, branch or resource binding differs.",
        "compositing": "A same-frame distinct input exposes a different native pass order, resource or blend word.",
        "display": "A permitted same-case internal target differs in selected format, ordered transfer, timing or exact word.",
    }
    ordered, visiting, done = [], set(), set()

    def visit(key):
        if key in done:
            return
        if key in visiting:
            raise ValueError("cycle: " + key)
        visiting.add(key)
        for dep in sorted(ops[key]["dependencies"]):
            visit(dep)
        visiting.remove(key)
        done.add(key)
        ordered.append(key)

    for key in sorted(ops):
        visit(key)
    if set(ownership["operationPasses"]) != set(ops):
        raise ValueError("Explicit owner review needed for changed operation inventory")
    rows = []
    for key in ordered:
        op = ops[key]
        family = op["family"]
        passes = ownership["operationPasses"][key]
        domain = domains[family]
        if key in ("numeric-gpu", "numeric-derivatives", "sdf.gpu-finite-execution", "sdf.mesh-helper-execution"):
            domain = "native-gpu-semantics"
        if key.startswith("sdf.") and op["status"] != "native-proof":
            if domain != "native-gpu-semantics":
                domain = "retained-private"
        if key.startswith("window-") or key == "event-activation":
            domain = "active-window-analysis"
        rows.append({
            "id": key, "family": family, "baseline": key in ledger["baseline"],
            "status": op["status"], "ownerPass": passes[0], "relatedPasses": passes[1:],
            "prerequisites": op["dependencies"], "remainingOrProofScope": op["limitation"],
            "evidence": op["evidence"], "measurementDomain": domain,
            "precisionContract": ledger["precisionContract"],
            **({"inputProviderScope": ledger["inputProviderScope"]} if key in scope["affectedOperations"] else {}),
            **({"environmentContract": ledger["environmentContract"]} if key.startswith("env-") or key in ("time-color-hdr-chain","time-material-hdr-encode-resolved") else {}),
            "testDomainRef": f"evidence/native-pass-ownership.json#/testDomains/{passes[0]-1}",
            "falsifier": falsifiers[family] + " Evaluate specifically against: " + op["limitation"],
        })
    obligation_passes = {"LG-SR-NATIVE": [9,19], "LG-Q-NUMERICAL": [32,33], "LG-P-SCALARS": [11,15]}
    obligations = []
    for r in frontier["obligations"]:
        i = r["id"]
        obligations.append({"id":i, "status":r["status"], "ownerPass":obligation_passes[i][0],
                            "relatedPasses":obligation_passes[i][1:],
                            "prerequisites":ledger["oracleObligations"][i],
                            "remaining":r["required_evidence"], "known":r["known"],
                            "falsifier":"Any uncovered required path, missing causal join, or counterexample to the required evidence prevents closure.",
                            "evidence":"evidence/qualification/owned-observation/oracle-frontier.json",
                            **({"localEvidence":ops["numeric-gpu"]["evidence"],"localScope":ops["numeric-gpu"]["limitation"]} if i=="LG-SR-NATIVE" else {})})
    return {"schema":1, "target":ledger["target"], "baselineSHA256":ledger["baselineSHA256"],
            "baselineCount":len(ledger["baseline"]), "currentCount":len(rows),
            "inputProviderScope":ledger["inputProviderScope"],
            "dependencyOrder":"prerequisites before consumers; scheduled passes may revisit downstream resolved inputs",
            "operations":rows, "oracleObligations":obligations, "measurementCapabilities":capabilities["domains"],
            "upstreamOracleCommit":frontier["commit"], "pinnedOracleCommit":frontier["pinnedCommit"]}


def validate(matrix):
    expected = build()
    if matrix != expected:
        raise ValueError("Closure matrix stale, incomplete or modified; review and regenerate")
    known = set()
    domains = {d["id"] for d in matrix["measurementCapabilities"]}
    for row in matrix["operations"]:
        if row["id"] in known or not set(row["prerequisites"]) <= known:
            raise ValueError("Invalid topological order")
        if row["measurementDomain"] not in domains or not 2 <= row["ownerPass"] <= 33:
            raise ValueError("Invalid domain or owner")
        known.add(row["id"])
    for domain in matrix["measurementCapabilities"]:
        for path in domain["paths"]:
            if not (ROOT / path).exists():
                raise ValueError("Missing evidence: " + path)
    if len(matrix["oracleObligations"]) != 3:
        raise ValueError("Missing Oracle obligations")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--write", action="store_true")
    a = p.parse_args()
    if a.write:
        matrix = build()
        validate(matrix)
        OUT.write_text(json.dumps(matrix, indent=2) + "\n")
    else:
        matrix = json.loads(OUT.read_text())
        validate(matrix)
    print(json.dumps({"operations":len(matrix["operations"]), "obligations":len(matrix["oracleObligations"]),
                      "baseline":matrix["baselineCount"]}))


if __name__ == "__main__":
    main()
