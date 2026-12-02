"""Owned target button qualification with matched no-event controls.

The historical strict invariance verifier is separate: native observations
contradict its universal assertion. Do not discard or retry changed rows.
"""
import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import struct
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PROBE = ROOT / "native/AdaptiveButtonProbe.swift"
WITNESS = ROOT / "evidence/button-appearance.json"
VARIABLE = {"inputFaceColorMatrixBlack", "inputFaceColorMatrixWhite"}

def decode(word):
    assert isinstance(word, str) and len(word) == 16
    return struct.unpack(">d", bytes.fromhex(word))[0]

def face(words, fill):
    assert len(words) == len(fill) == 1
    w = words[0]
    for key in VARIABLE | {"inputFaceColorMatrixSaturation"}:
        v = decode(w[key])
        assert math.isfinite(v) and 0 <= v <= (2 if key.endswith("Saturation") else 1.2)
    assert len(fill[0]) == 4
    assert all(0 <= decode(x) <= 1 for x in fill[0])

def validate(lines, style, scheme, sequence, control, witness):
    rows = [json.loads(x) for x in lines if x.startswith("{")]
    assert lines.count("CLICK") == int(sequence == "inside" and control == "events")
    expected = witness["sequences"][sequence]
    assert len(rows) == len(expected)
    m = witness["schemes"][scheme]
    baseline = rows[0]["beforeScalars"]
    baseline_fill = rows[0]["beforeFill"]
    face(baseline, baseline_fill)
    changes = []
    for row, (stage, pressed) in zip(rows, expected):
        pressed = pressed and control == "events"
        assert (row["stage"], row["style"], row["scheme"]) == (stage, style, scheme)
        assert row["textMatrices"] == [m["pressed" if pressed else "idle"]]
        assert row["layers"] == 17 + int(pressed)
        assert row["beforeScalars"] == baseline and row["beforeFill"] == baseline_fill
        if stage == "baseline":
            assert row["backdrops"] == 1
            continue
        assert row["added"] == int(pressed)
        assert row["overlayMatrices"] == ([{"matrix": m["overlay"], "opacity": 1, "rgba": [1,1,1,1]}] if pressed else [])
        assert row["delay"] == 0.12
        current, fill = row["currentScalars"], row["currentFill"]
        face(current, fill)
        assert set(current[0]) == set(baseline[0])
        diff = {k: [baseline[0][k], current[0][k]] for k in current[0] if current[0][k] != baseline[0][k]}
        assert row["unchangedBackdropScalars"] == (not diff)
        assert set(diff) <= VARIABLE, (style, scheme, sequence, control, stage, diff)
        if diff or fill != baseline_fill:
            changes.append({"stage": stage, "scalarWords": diff, "fillWords": [baseline_fill, fill]})
    return {"style": style, "scheme": scheme, "sequence": sequence, "control": control,
            "clicks": lines.count("CLICK"), "rows": rows, "adaptiveChanges": changes}

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--output", type=Path, default=ROOT/"benchmark-output/adaptive-button.json")
    a = p.parse_args()
    assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip() == "25F80"
    assert subprocess.check_output(["sysctl","-n","machdep.cpu.brand_string"],text=True).strip() == "Apple M2"
    witness=json.loads(WITNESS.read_text())
    cases=[(s,k,"inside") for s in witness["styles"] for k in witness["schemes"]]+[("regular","dark","outside")]
    report={"target":"25F80 / Apple M2","sourceSHA256":hashlib.sha256(PROBE.read_bytes()).hexdigest(),
            "witnessSHA256":hashlib.sha256(WITNESS.read_bytes()).hexdigest(),"runs":[],
            "scope":"Exact text, overlay, click and layer endpoints; full scalar words; only face black/white and fill may vary. No universal invariance or feedback timing claim."}
    a.output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="lp26-adaptive-button-") as tmp:
        d=Path(tmp)
        for name in ("home","tmp","cache","clang"): (d/name).mkdir()
        env=dict(os.environ,HOME=str(d/"home"),TMPDIR=str(d/"tmp"),XDG_CACHE_HOME=str(d/"cache"),SWIFT_MODULE_CACHE_PATH=str(d/"cache"),CLANG_MODULE_CACHE_PATH=str(d/"clang"))
        exe=d/"probe"
        subprocess.run(["xcrun","swiftc","-module-cache-path",str(d/"cache"),"-Xcc","-fmodules-cache-path="+str(d/"clang"),str(PROBE),"-o",str(exe)],env=env,check=True,timeout=90)
        for style,scheme,sequence in cases:
            for control in ("control","events"):
                args=[str(exe),style,scheme,sequence]+(["no-events"] if control=="control" else [])
                lines=subprocess.check_output(args,env=env,text=True,timeout=20).splitlines()
                run=validate(lines,style,scheme,sequence,control,witness)
                report["runs"].append(run)
                a.output.write_text(json.dumps(report,separators=(",",":"))+"\n")
    print(json.dumps({"cases":len(cases),"runs":len(report["runs"]),"observations":sum(len(r["rows"]) for r in report["runs"]),
                      "varyingRuns":sum(bool(r["adaptiveChanges"]) for r in report["runs"]),"scope":report["scope"]}))

if __name__=="__main__":
    main()
