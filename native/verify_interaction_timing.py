#!/usr/bin/env python3
"""Owned-window model/presentation matrix observations. Not a frame timing law."""
import argparse
import hashlib
import json
import pathlib
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
PROBE = ROOT / "native/InteractionTimingProbe.swift"

def analyze(directory):
    expected = json.loads((ROOT / "evidence/button-appearance.json").read_text())
    runs = []
    for scheme in ("dark", "light"):
        for control in ("events", "control"):
            lines = (directory / f"{scheme}-{control}.jsonl").read_text().splitlines()
            rows = [json.loads(line) for line in lines if line.startswith("{")]
            assert len(rows) == 53
            assert lines.count("CLICK") == int(control == "events")
            assert rows[0]["stage"] == "baseline"
            m = expected["schemes"][scheme]
            assert rows[0]["textMatrices"] == [m["idle"]]
            prior_time = -1.
            for stage in ("hover", "down", "drag", "up"):
                stage_rows = [r for r in rows[1:] if r["stage"] == stage]
                assert len(stage_rows) == 13
                prior_time = -1.
                for row in stage_rows:
                    assert row["observedElapsed"] >= prior_time
                    prior_time = row["observedElapsed"]
                    pressed = control == "events" and stage in ("down", "drag")
                    text = [v for v in row["modelPresentation"] if "CGDrawingLayer" in v["class"]]
                    overlay = [v for v in row["modelPresentation"] if v["isAdded"] and v["class"] == "CALayer"]
                    assert len(text) == 1 and len(overlay) == int(pressed)
                    for v in text:
                        assert v["modelMatrix"] == v["presentationMatrix"] == m["pressed" if pressed else "idle"]
                        assert v["modelOpacity"] == v["presentationOpacity"] == 1
                        assert v["animations"] == []
                    for v in overlay:
                        assert v["modelMatrix"] == v["presentationMatrix"] == m["overlay"]
                        assert v["modelOpacity"] == v["presentationOpacity"] == 1
                        assert v["animations"] == []
            # Preserve material feedback variation independently. The original
            # strict native button verifier is intentionally not replaced.
            changed = sum(r["unchangedBackdropScalars"] is not True for r in rows[1:])
            runs.append({"scheme":scheme,"control":control,"clicks":lines.count("CLICK"),
                         "changedBackdropObservations":changed,"rows":rows})
    return {"target":"25F80 / Apple M2","sourceSHA256":hashlib.sha256(PROBE.read_bytes()).hexdigest(),
            "scope":"Owned Regular button, direct window events, sampled model and presentation matrices. Time starts after sendEvent returns. Runloop/inspection overhead is included; no display latency, true hover, optical spring or universal feedback law.",
            "runs":runs}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--input-dir", type=pathlib.Path)
    p.add_argument("--output", type=pathlib.Path, default=ROOT/"benchmark-output/button-presentation.json")
    a=p.parse_args()
    if subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()!="25F80":
        raise RuntimeError("Exact target build required")
    if a.input_dir:
        report=analyze(a.input_dir)
    else:
        with tempfile.TemporaryDirectory(prefix="lp26-button-presentation-") as tmp:
            d=pathlib.Path(tmp)
            subprocess.run(["xcrun","swiftc","-O",str(PROBE),"-o",str(d/"probe")],check=True,timeout=90)
            for scheme in ("dark","light"):
                for control in ("events","control"):
                    args=[str(d/"probe"),"regular",scheme,"inside","series"]
                    if control=="control":args.append("no-events")
                    with (d/f"{scheme}-{control}.jsonl").open("w") as f:
                        subprocess.run(args,stdout=f,check=True,timeout=60)
            report=analyze(d)
    a.output.parent.mkdir(parents=True,exist_ok=True)
    a.output.write_text(json.dumps(report,separators=(",",":"))+"\n")
    print(json.dumps({"runs":len(report["runs"]),"observations":sum(len(r["rows"])-1 for r in report["runs"]),
                      "changedBackdropObservations":sum(r["changedBackdropObservations"] for r in report["runs"])}))

if __name__=="__main__":main()
