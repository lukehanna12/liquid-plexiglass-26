#!/usr/bin/env python3
"""Replay the first successor in independent JS and Rust from exact retained native bytes."""
import argparse, base64, hashlib, json, lzma, math, pathlib, struct, subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser()
p.add_argument("--oracle",type=pathlib.Path,required=True)
a=p.parse_args()
oracle=a.oracle.resolve()
# Accept an exact checkout or a minimal, identity-checked blob extraction.
# The four Git blob identities come from the pinned Oracle tree.
blobs={
    "model/compositor_c_stage.py":"e66a7c1fad0052c3fd84110df6d3e82befde0409",
    "model/compositor_successor.py":"9c625d2dc4cceb1567fe08799233fd46727ad36f",
    "model/primary_evidence/compositor/c_stage_operator.json.xz":"af78b4fd5cdfc8b6c8407c4ea3d6dde3374bf952",
    "model/primary_evidence/compositor/m2_successor.json.xz":"0a0d43afdcdf7e19f9e9525c4bd6aa3ee8f81b0e",
}
for path,expected_blob in blobs.items():
    raw=(oracle/path).read_bytes()
    actual=hashlib.sha1(("blob "+str(len(raw))+"\0").encode()+raw).hexdigest()
    if actual!=expected_blob:
        raise RuntimeError("Pinned Oracle blob mismatch: "+path)
# Original verifier checks full source, actor/action lineage and all resource hashes.
subprocess.run(["python3",str(oracle/"model/compositor_successor.py")],check=True,timeout=30)
subprocess.run(["python3",str(oracle/"model/compositor_c_stage.py")],check=True,timeout=30)
w=json.loads(lzma.decompress((oracle/"model/primary_evidence/compositor/m2_successor.json.xz").read_bytes()))
objects={k:base64.b64decode(v) for k,v in w["objects"].items()}
lines=[];expected=[];untouched=0
for case in w["cases"]:
    first=case["first_successor"]
    v=objects[first["vertex_0_5_stride48_sha256"]]
    positions=[struct.unpack_from("<4f",v,n*48) for n in range(6)]
    source=struct.unpack_from("<4H",v,32)
    x0=math.ceil(min(v[0] for v in positions)-.5);x1=math.ceil(max(v[0] for v in positions)-.5)
    y0=math.ceil(min(v[1] for v in positions)-.5);y1=math.ceil(max(v[1] for v in positions)-.5)
    ingress=objects[case["readbacks"]["glass_ingress"]["sha256"]]
    result=objects[case["readbacks"]["first_successor"]["sha256"]]
    for y in range(192):
        for x in range(256):
            i=(y*256+x)*8
            if x0<=x<x1 and y0<=y<y1:
                d=struct.unpack_from("<4H",ingress,i);o=struct.unpack_from("<4H",result,i)
                lines.append(" ".join(map(str,(0,*source,*d))))
                expected.append(" ".join(map(str,o)))
            else:
                assert ingress[i:i+8]==result[i:i+8]
                untouched+=1
data="\n".join(lines)+"\n"
for cmd in (["node","scripts/compositor-cli.mjs"],["cargo","run","--quiet","--","--compositor"]):
    got=subprocess.check_output(cmd,cwd=ROOT,input=data,text=True,timeout=120).splitlines()
    if got!=expected:
        i=next((i for i,(x,y) in enumerate(zip(got,expected)) if x!=y),None)
        raise AssertionError((cmd,i,got[i] if i is not None else len(got),expected[i] if i is not None else len(expected)))
print(json.dumps({"firstSuccessorExactPixels":len(expected),"unchangedPixels":untouched,"cases":len(w["cases"]),"scope":"native internal attachment replay, no active display"}))
