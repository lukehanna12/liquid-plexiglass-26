"""Verify public owned destination readback metadata and negative lineage controls."""
import argparse
from collections import Counter
import gzip
import hashlib
import itertools
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
P=ROOT/"evidence/qualification/native-capture-grid"
PROBE=ROOT/"native/observation/CaptureGridScenes.m"
DISCOVERY=P/"CaptureGridScenes.discovery.m"
IDENTITY=[1,0,0,1,0,0]
def sha(b):
    return hashlib.sha256(b).hexdigest()
def owned_pattern(w,h,s):
    data=bytearray()
    for y in range(h):
        for x in range(w):
            data.extend(((13*x+7*y+71*s)&255,(41*(x//7)+19*(y//5)+113*s)&255,(17*(x^y)+37*s)&255,255))
    return sha(data)
def read(raw):
    return [json.loads(l) for l in raw.splitlines()]
def key(r):
    return (r["mode"],r["sourceDensity"],r["destinationDensityRequest"],r["destinationFormat"],r["style"],r["case"],r["seed"])
def build():
    discovery=read((P/"discovery-scenes.jsonl").read_bytes())
    assert len(discovery)==96
    assert all(x["beforeRenderAffine"]==x["afterRenderAffine"]==x["requestedAffine"] for x in discovery)
    assert all(x["ownedReadbackComplete"] and not x["windowIsKey"] for x in discovery)
    assert all(x["ownedDestinationNonzeroBytes"]>0 for x in discovery)
    assert all(x["actualNativeSourceResource"] is None and x["actualNativeCaptureTiming"] is None for x in discovery)
    assert sum(x["afterRenderAffine"]!=IDENTITY for x in discovery)==80
    raw=[gzip.decompress((P/f"full-scenes-{i}.jsonl.gz").read_bytes()) for i in (1,2)]
    runs=list(map(read,raw))
    expected=list(itertools.product(("single","overlap","nested","clip"),(1,2),(1,2),(80,115),("regular","clear"),range(6),(0,1)))
    model={"single":1,"overlap":2,"nested":2,"clip":1}
    patterns={(d,s):owned_pattern(192*d,128*d,s) for d,s in itertools.product((1,2),(0,1))}
    counts=Counter()
    alloc=Counter()
    for run in runs:
        assert list(map(key,run))==expected and len(run)==768
        for r in run:
            assert r["actualNativeSourceResource"] is None and r["actualNativeCaptureTiming"] is None
            assert r["ownedReadbackComplete"] and not r["windowIsKey"]
            assert r["beforeRenderAffine"]==r["requestedAffine"]==r["afterRenderAffine"]
            assert (r["afterRenderAffine"]==IDENTITY)==(r["case"]==0)
            assert len(r["backdropModelLayers"])==model[r["mode"]]
            assert r["ownedSourceContentsScale"]==r["sourceDensity"]
            assert r["ownedSourceSize"]==[192*r["sourceDensity"],128*r["sourceDensity"]]
            assert r["ownedSourceSHA256"]==patterns[r["sourceDensity"],r["seed"]]
            assert r["ownedDestinationSize"]==[192*r["destinationDensityRequest"],128*r["destinationDensityRequest"]]
            assert r["ownedWorkingColorSpace"]==("sRGB" if r["destinationFormat"]==80 else "extended-linear-sRGB")
            assert r["ownedDestinationAllocationBytes"]>0 and r["ownedDestinationMipLevels"]==1
            assert r["ownedDestinationStorageMode"]==0 and r["ownedDestinationUsage"]==5
            assert r["ownedReadbackGPUStartTime"]>0 and r["ownedReadbackGPUEndTime"]>=r["ownedReadbackGPUStartTime"]
            assert r["ownedDestinationNonzeroBytes"]>0
            assert int(r["ownedDestinationResourceID"],16)>0
            counts["nonidentityReadbacks"]+=r["case"]!=0
            counts["nonzeroReadbacks"]+=1
            counts["timedOwnedReadbacks"]+=1
            alloc[(r["destinationFormat"],r["destinationDensityRequest"],r["ownedDestinationAllocationBytes"])]+=1
        assert len({r["ownedDestinationLabel"] for r in run})==64
        # IDs are opaque and non-discriminating across sequential lifetimes.
        assert len({r["ownedDestinationResourceID"] for r in run})==1
        for _,group in itertools.groupby(run,key=lambda x:x["ownedDestinationLabel"]):
            g=list(group)
            assert len(g)==12
            assert len({x["ownedDestinationResourceID"] for x in g})==1
            for a,b in zip(g[::2],g[1::2]):
                assert key(a)[:-1]==key(b)[:-1]
                assert a["ownedSourceSHA256"]!=b["ownedSourceSHA256"]
                assert a["ownedDestinationSHA256"]!=b["ownedDestinationSHA256"]
                counts["contentDiscriminations"]+=1
            for seed in (0,1):
                assert len({x["ownedSourceSHA256"] for x in g if x["seed"]==seed})==1
                assert len({x["ownedDestinationSHA256"] for x in g if x["seed"]==seed})==6
                counts["sixGeometryHashGroups"]+=1
    residuals=[]
    for a,b in zip(*runs):
        assert key(a)==key(b) and a["ownedSourceSHA256"]==b["ownedSourceSHA256"]
        if a["ownedDestinationSHA256"]!=b["ownedDestinationSHA256"]:
            residuals.append({"case":list(key(a)),"first":a["ownedDestinationSHA256"],"second":b["ownedDestinationSHA256"]})
    assert len(residuals)==8 and all(r["case"][-2]==1 for r in residuals)
    return {
        "target":"25F80 / Apple M2 / G14G",
        "discoveryCases":96,
        "heldoutCasesPerProcess":768,
        "independentFullProcesses":2,
        "totalFullObservations":1536,
        **dict(counts),
        "sameSourceAcrossProcessPairs":768,
        "sameDestinationAcrossProcessPairs":760,
        "repeatDestinationResiduals":residuals,
        "allocationObservations":[{"pixelFormat":f,"requestedDestinationDensity":d,"allocatedBytes":a,"observations":n} for (f,d,a),n in sorted(alloc.items())],
        "distinctPublicResourceIDPerProcess":1,
        "actualNativeSourceResourceJoins":0,
        "actualNativeCaptureTimeJoins":0,
        "sha256":{str(f.relative_to(ROOT)):sha(f.read_bytes()) for f in [PROBE,DISCOVERY,P/"discovery-scenes.jsonl",P/"full-scenes-1.jsonl.gz",P/"full-scenes-2.jsonl.gz"]},
        "rawFullSHA256":[sha(x) for x in raw],
        "scope":"Public owned CGImage source, persistent public model glass affine, actual owned destination texture metadata and queue-ordered readback only. Opaque resource ID is reused across sequential lifetimes and cannot identify native backdrop. Working space coupled to destination format. All non-key; no internal capture time/texture join. Eight repeat destination residuals retained without fitting or inferred cause.",
    }
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--write",action="store_true")
    args=p.parse_args()
    r=build()
    if args.write:
        (P/"scene-receipt.json").write_text(json.dumps(r,indent=2)+"\n")
    else:
        assert json.loads((P/"scene-receipt.json").read_text())==r
    print(json.dumps({k:r[k] for k in ("discoveryCases","totalFullObservations","nonidentityReadbacks","contentDiscriminations","sixGeometryHashGroups","sameDestinationAcrossProcessPairs","actualNativeSourceResourceJoins")}))
if __name__=="__main__":
    main()
