"""Reproduce the pinned mounted SwiftUI tint/environment graph, no screenshots."""
import argparse
import hashlib
import json
import lzma
import os
from pathlib import Path
import re
import subprocess
import tempfile

def parse(text):
    rows = []
    row = None
    current = None
    for line in text.splitlines():
        match = re.fullmatch(r"CASE index=(\d+) style=(\w+) scheme=(\w+) tint=(\d+) interactive=(true|false)", line)
        if match:
            i, style, scheme, tint, interact = match.groups()
            row = dict(index=int(i), style=style, scheme=scheme, tint_code=int(tint),
                       interactive=interact=="true", filters=[], layer_count=0)
            rows.append(row)
            current = None
        elif row is None:
            continue
        elif line.startswith("SCALE bits="):
            row["scale_bits_f64_be"] = line[11:]
        elif line.startswith("LAYER depth="):
            row["layer_count"] += 1
        elif line.startswith("FILTER type="):
            current = dict(type=line[12:], inputs={})
            row["filters"].append(current)
        elif line.startswith("INPUTCOUNT "):
            current["count"] = int(line.split()[1])
        elif line.startswith("INPUT "):
            _, key, value = line.split(" ", 2)
            current["inputs"][key] = value
    return rows

def run(oracle):
    witness = json.loads(lzma.decompress((oracle/"model/primary_evidence/scalars/live_swiftui_tint_scheme_native.json.xz").read_bytes()))
    if subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip() != "25F80":
        raise RuntimeError("Exact native target required")
    for name, digest in witness["sources_sha256"].items():
        if hashlib.sha256((oracle/name).read_bytes()).hexdigest()!=digest:
            raise RuntimeError("Pinned probe source mismatch")
    expected = []
    for row in witness["cases"]:
        expected.append({k:row[k] for k in ("index","style","scheme","tint_code","interactive","scale_bits_f64_be")} |
                        {"layer_count":len(row["layers"]), "filters":[{k:f[k] for k in ("type","count","inputs")} for f in row["filters"]]})
    with tempfile.TemporaryDirectory(prefix="lp26-tint-native-") as folder:
        root=Path(folder)
        for name in ("cache","clang","home","tmp"):
            (root/name).mkdir()
        env=dict(os.environ, HOME=str(root/"home"), TMPDIR=str(root/"tmp"),
                 XDG_CACHE_HOME=str(root/"cache"), SWIFT_MODULE_CACHE_PATH=str(root/"cache"),
                 CLANG_MODULE_CACHE_PATH=str(root/"clang"))
        objc=oracle/"model/probes/target_swiftui_tint_environment.m"
        swift=oracle/"model/probes/target_swiftui_tint_environment.swift"
        subprocess.run(["xcrun","clang","-fobjc-arc","-fmodules-cache-path="+str(root/"clang"),"-c",str(objc),"-o",str(root/"probe.o")],env=env,check=True,timeout=90)
        subprocess.run(["xcrun","swiftc","-module-cache-path",str(root/"cache"),"-Xcc","-fmodules-cache-path="+str(root/"clang"),str(swift),str(root/"probe.o"),"-o",str(root/"probe")],env=env,check=True,timeout=90)
        results=[]
        for repeat in range(2):
            result=subprocess.run([str(root/"probe")],env=env,text=True,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=90)
            observed=parse(result.stdout)
            if observed!=expected:
                if len(observed)!=len(expected):
                    raise RuntimeError(f"Case count: {len(observed)} expected {len(expected)}")
                for i,(a,b) in enumerate(zip(observed,expected)):
                    if a!=b:
                        raise RuntimeError(f"Native state mismatch at case {i}: "+str([k for k in b if a.get(k)!=b[k]]))
            results.append(hashlib.sha256(json.dumps(observed,sort_keys=True,separators=(",",":")).encode()).hexdigest())
    print(json.dumps({"casesPerProcess":104,"processes":2,"exactStaticGraphCases":208,"semanticDigests":results,"scope":"all captured layer counts, capture-scale words and CAFilter input values; no dynamic event or shader execution claim"}))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--oracle",type=Path,required=True);run(p.parse_args().oracle.resolve())
