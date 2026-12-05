"""Verify source-bound CPU observations and run independent language replays."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

from corpus import cases
from exact import evaluate
from unit_point import cases as unit_cases, predict as unit_predict

ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
DATA=ROOT/"evidence/qualification/native-numeric-contract"

def sha(b):
    return hashlib.sha256(b).hexdigest()

def verify():
    receipt=json.loads((DATA/"receipt.json").read_text())
    assert receipt["target"]=={"productVersion":"26.5.1","build":"25F80","device":"Apple M2","machine":"arm64","gpuTarget":"G14G (retained Oracle identity)"}
    assert receipt["fpcr"]==["0000000000000000"]*2
    assert receipt["scope"]=="owned CPU instruction execution; not private Glass FPCR or native GPU execution"
    for name,h in receipt["sources"].items():
        assert sha((ROOT/name).read_bytes())==h,name
    raw=gzip.decompress((DATA/"native-words.tsv.gz").read_bytes())
    assert sha(raw)==receipt["outputSHA256"]
    actual=[int(x,16) for x in raw.splitlines()]
    rows=cases()
    assert len(rows)==len(actual)==receipt["cases"]
    inputs="".join(f"{op} {a:016x} {b:016x} {c:016x}\n" for phase,op,a,b,c in rows).encode()
    assert sha(inputs)==receipt["inputSHA256"]
    assert dict(Counter(phase for phase,*_ in rows))==receipt["phaseCounts"]
    assert dict(Counter(str(op) for _,op,*_ in rows))==receipt["operationCounts"]
    for (phase,op,a,b,c),v in zip(rows,actual):
        assert v==evaluate(op,a,b,c),(phase,op,hex(a),hex(b),hex(c),hex(v))
    return rows,actual

def verify_unit_point():
    receipt=json.loads((DATA/"unit-point-receipt.json").read_text())
    assert receipt["target"]==json.loads((DATA/"receipt.json").read_text())["target"]
    assert receipt["replicates"]==2
    assert receipt["scope"]=="public SwiftUI UnitPoint value getter/setter and magnitudeSquared, not private event-derived focus"
    for name,h in receipt["sources"].items():
        assert sha((ROOT/name).read_bytes())==h,name
    raw=gzip.decompress((DATA/"unit-point-words.tsv.gz").read_bytes())
    assert sha(raw)==receipt["outputSHA256"]
    actual=[tuple(int(w,16) for w in l.split()) for l in raw.splitlines()]
    rows=unit_cases()
    assert len(rows)==len(actual)==receipt["cases"]==1024
    assert receipt["outputFields"]==5*len(rows)
    inputs="".join(" ".join(f"{w:016x}" for w in r[1:])+"\n" for r in rows).encode()
    assert sha(inputs)==receipt["inputSHA256"]
    assert dict(Counter(r[0] for r in rows))==receipt["phaseCounts"]
    inf=lambda w:(w&0x7ff0000000000000)==0x7ff0000000000000
    assert sum(inf(a[0]) or inf(a[1]) for a in actual)==receipt["encodeOverflowCases"]
    assert sum(inf(a[2]) for a in actual)==receipt["normOverflowCases"]
    for (phase,*words),v in zip(rows,actual):
        assert v==unit_predict(*words),(phase,words,v)
    return rows,actual,inputs,raw

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--replay-only",action="store_true")
    p.add_argument("--live",action="store_true")
    args=p.parse_args()
    rows,actual=verify()
    unit_rows,unit_actual,unit_inputs,unit_raw=verify_unit_point()
    with tempfile.TemporaryDirectory(prefix="lp26-numeric-") as temp:
        path=Path(temp)
        table=path/"replay.tsv"
        table.write_text("".join(f"{op} {a:016x} {b:016x} {c:016x} {v:016x}\n" for (_,op,a,b,c),v in zip(rows,actual)))
        unit_table=path/"unit.tsv"
        unit_table.write_text("".join(" ".join(f"{w:016x}" for w in (*r[1:],*v))+"\n" for r,v in zip(unit_rows,unit_actual)))
        if args.live:
            assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
            assert subprocess.check_output(["sw_vers","-productVersion"],text=True).strip()=="26.5.1"
            assert subprocess.check_output(["uname","-m"],text=True).strip()=="arm64"
            assert "Apple M2" in subprocess.check_output(["system_profiler","SPHardwareDataType"],text=True)
            exe=path/"probe"
            subprocess.run(["clang","-O2","-ffp-contract=off","-fno-fast-math",str(HERE/"CPUProbe.c"),"-o",str(exe)],check=True)
            inputs="".join(f"{op} {a:016x} {b:016x} {c:016x}\n" for _,op,a,b,c in rows).encode()
            for _ in range(2):
                r=subprocess.run([str(exe)],input=inputs,capture_output=True,check=True)
                assert r.stderr==b"FPCR 0000000000000000\n"
                assert r.stdout==gzip.decompress((DATA/"native-words.tsv.gz").read_bytes())
            unit_exe=path/"unit-point"
            subprocess.run(["swiftc","-O","-module-cache-path",str(path/"swift-cache"),str(HERE/"PublicUnitPoint.swift"),"-o",str(unit_exe)],check=True)
            for _ in range(2):
                r=subprocess.run([str(unit_exe)],input=unit_inputs,capture_output=True,check=True)
                assert r.stdout==unit_raw
        if not args.replay_only:
            env=dict(os.environ,LP_NUMERIC_CASES=str(table),LP_UNIT_POINT_CASES=str(unit_table))
            subprocess.run(["node","--test","tests/native-numeric-contract.test.mjs"],cwd=ROOT,env=env,check=True)
            subprocess.run(["cargo","test","--test","native_numeric_contract"],cwd=ROOT,env=env,check=True)
            subprocess.run(["cargo","test","--lib","output_color::tests::ieee_half_transport_boundaries"],cwd=ROOT,env=env,check=True)
    print(json.dumps({"cases":len(rows),"unitPointContexts":len(unit_rows),"unitPointFields":5*len(unit_rows),"rationalMismatches":0,"liveReplicates":2 if args.live else 0,
                      "scope":"owned instructions and finite operand corpus; private execution state remains open"}))

if __name__=="__main__":
    main()
