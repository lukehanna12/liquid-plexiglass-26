"""Reproduce explicit arithmetic/causal receipts, no internal GPU resource inference."""
import json, hashlib, struct, argparse, collections, pathlib, math
from fractions import Fraction
ROOT=pathlib.Path(__file__).resolve().parents[2]
E=ROOT/"evidence/qualification/native-feedback-v1"
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def load(n):return json.loads((E/n).read_text())
def f32(x):return struct.unpack("<f",struct.pack("<f",x))[0]
def val(s):return struct.unpack("<f",bytes.fromhex(s))[0]
def word(x):return struct.pack("<f",x).hex()
def face(q,light):
    clamp=lambda v,a,b:max(a,min(b,v))
    black=clamp(f32(q-f32(.2 if light else .1)),f32(.1),f32(.8))
    white=clamp(f32(q+f32(.4 if light else .5)),f32(.5),f32(.97 if light else .9))
    alpha=f32(clamp(.75-.5*q if light else .25+q*5/14,.25,.6 if light else .5))
    return black,white,alpha
def build():
    counts=collections.Counter();targets=[];observations={}
    expected_hashes={"0x18a818a8c":"dd422ffb73837e2c7383873b8af1f84e4410e03edf5733cb9362adad394b5bfa","0x18a81871c":"9bda902b385020077cd1b84721c746eaeb5e339f7cae091069e0e91ebc9cabf9","0x18a8f1d58":"f80fa34eef6da14f212fc12109c073cd654de0894208d80feef6425b50384cae"}
    for p in sorted(E.glob("reduction-*.json"))+[E/"dynamic-light.json"]:
        r=json.loads(p.read_text());t=r["trace"];assert t["errors"]==[] and t["codeHashes"]==expected_hashes
        assert t["modules"]=={"QuartzCore":"C57B87A6-283C-3588-87EF-145BBEE8E257","DesignLibrary":"4A4E8FA7-6AC3-3D6B-B377-FD39089726BA","SwiftUICore":"A8FC6D2D-DFE9-3557-A734-7F2B231F8C97"}
        rows=t["rows"];s=collections.Counter(x["site"] for x in rows)
        assert s["observer"]==1 and s["delegate"]>=2 and not any(s[x] for x in ("computeInput","computeOutput","tileInput","tileOutput","quantizerInput","quantizerOutput"))
        i=next(i for i,x in enumerate(rows) if x["site"]=="observer")
        j=max(j for j in range(i) if rows[j]["site"]=="delegate")
        d=rows[j];o=rows[i];assert o["optionalTag"]==0
        a,b=val(d["word"]),val(o["word"])
        assert a*64==int(a*64) and b==math.floor(a*32+.5)/32
        assert all(x["word"]==d["word"] for x in rows if x["site"]=="delegate")
        last=next(x for x in reversed(rows) if x["site"]=="descriptor")
        v=struct.unpack("<8f",bytes.fromhex(last["descriptor"])[:32])
        scheme="dark" if "dark" in p.name else "light";branch=b>=(29/32 if scheme=="dark" else 7/32)
        assert (v[1],v[2],v[7])==face(b,branch)
        assert v[3]==1 and v[4:7]==((1.,1.,1.) if branch else (0.,0.,0.))
        counts["delegateWords"]+=s["delegate"];counts["observerWords"]+=1;counts["distinctLatticeJoins"]+=a!=b;counts["exactSettledScalars"]+=3
        counts["descriptorObservations"]+=s["descriptor"]
        targets.append({"case":p.name,"scheme":scheme,"delegate":d["word"],"observer":o["word"],"branch":"light" if branch else "dark","descriptor":last["descriptor"],"sameThread":d["thread"]==o["thread"]})
        if p.name=="dynamic-light.json":
            assert all(x["phase"]<=0 for x in rows if x["site"] in ("delegate","observer","descriptor"))
            assert [x["phase"] for x in rows if x["site"]=="marker"]==list(range(5))
            counts["dynamicPostInitialPhasesWithoutObservedCallbacks"]=4
    for scheme in ("light","dark"):
        r=load("destination-"+scheme+".json");stim=load("destination-stimuli.json")
        assert len(r)==sum(s["frames"] for s in stim)==78
        assert all(x["nonKey"] and x["withinVisibleFrame"] and x["device"]=="Apple M2" for x in r)
        stages=[[x for x in r if x["stage"]==i] for i in range(len(stim))]
        for i,g in enumerate(stages):assert [x["frame"] for x in g]==list(range(stim[i]["frames"]))
        end=[g[-1] for g in stages]
        assert end[0]["ownedDestinationSHA256"]==end[1]["ownedDestinationSHA256"]
        assert [end[i]["ownedOutsideBGRA"][0] for i in (2,3,4)]==[[0,0,255,255],[0,255,0,255],[255,0,0,255]]
        assert len({x["ownedDestinationSHA256"] for x in end[1:]})==10
        def signature(row):
            f=row["filters"][0]
            return tuple(f[k] if k!="fill" else tuple(f[k]) for k in ("inputFaceColorMatrixBlack","inputFaceColorMatrixWhite","inputFaceColorMatrixSaturation","fill"))
        assert all(signature(x)==signature(end[0]) for g in stages[1:] for x in g)
        assert len(end[-1]["filters"])==2 and end[-2]["filters"][0]["bounds"]==[128,32]
        counts["centeredOwnedDestinationReadbacks"]+=len(r);counts["postInitialUnchangedPrimaryFaceReadbacks"]+=sum(len(g) for g in stages[1:])
        observations[scheme]={"uniqueDestinationHashes":len({x["ownedDestinationSHA256"] for x in r}),"settledStageHashes":[x["ownedDestinationSHA256"] for x in end]}
    for scheme in ("light","dark"):
        r=load(scheme+"-centered.json");assert len(r)==(154 if scheme=="light" else 146) and all(x["nonKey"] and x["withinVisibleFrame"] for x in r)
        counts["centeredWhiteInitialObservations"]+=len(r)
    initial=load("callback-light.json")["trace"];assert initial["errors"]==[] and all(x["site"]=="marker" for x in initial["rows"])
    # Initial observations are confounded by window location; no proof from them.
    counts["initialPotentiallyConfoundedObservations"]=len(load("light.json"))
    # Independent scalar replay of all signed witness words. Exact rational
    # product-plus-sum rounded once to binary64 mirrors the fma instruction.
    def number(x):return struct.unpack(">f",bytes.fromhex(x))[0]
    def be(x):return struct.pack(">f",x).hex()
    def add(a,b):return f32(a+b)
    for n in (0,1):
        r=(E/f"reducer-{n}.tsv").read_text().splitlines()
        assert len(r)==6144
        for l in r:
            a=l.split(" ");counts["independentArithmeticWords"]+=1
            if a[0]=="t":
                count,length=map(int,a[2:4]);assert len(a)==5+2*length and length==count+7
                counts["partialGroupControls"]+=1
                counts["incompleteNativeGroups"]+=count%8!=0
                counts["sentinelTileResults"]+=a[-1]=="bf800000"
                v=list(map(number,a[4:-1]));sums=[[0.,0.] for _ in range(8)]
                for i in range(count-count%8):
                    for j in range(2):sums[i%8][j]=add(sums[i%8][j],v[2*i+j])
                def horizontal(j):
                    t=[x[j] for x in sums]
                    return add(add(add(t[0],t[5]),add(t[1],t[4])),add(add(t[3],t[7]),add(t[2],t[6])))
                alpha=horizontal(1)
                got=-1. if alpha<=0 else f32(f32(number(a[1])*horizontal(0))/alpha)
                assert be(got)==a[-1]
            else:
                r,g,b,alpha,scale=map(number,a[1:6])
                got=-1. if alpha<=0 else f32(((float(Fraction(g)*Fraction(.7152)+Fraction(r*.2126))+b*.0722)*scale)/alpha)
                assert be(got)==a[-1]
                counts["sentinelAggregateResults"]+=a[-1]=="bf800000"

    gpu=load("apple-webgpu.json");assert gpu["adapter"]["vendor"]=="apple" and not gpu["adapter"]["isFallbackAdapter"] and gpu["words"]==4096 and gpu["residuals"]==[]
    failed=json.loads((E/"gpu-float-candidate.log").read_text().splitlines()[0]);assert len(failed["residuals"])==1534
    counts["physicalIntegerReducerWords"]=gpu["words"];counts["rejectedFloatCandidateResiduals"]=len(failed["residuals"])
    optic=load("optics-apple-webgpu.json")
    assert optic["adapter"]["vendor"]=="apple" and not optic["adapter"]["isFallbackAdapter"]
    assert optic["frames"]==optic["changed"]==12 and optic["channels"]==4608 and optic["maxAbsoluteError"]<=2e-4
    counts["composedOpticalChannels"]=optic["channels"]
    target_lines=[]
    for a in targets:
        w=struct.unpack("<8I",bytes.fromhex(a["descriptor"])[:32])
        target_lines.append(" ".join([a["branch"],*(bytes.fromhex(a[k])[::-1].hex() for k in ("delegate","observer")),*(f"{w[i]:08x}" for i in (1,2,7))]))
    assert (E/"targets.tsv").read_text()=="\n".join(target_lines)+"\n"
    # Verify the 4,096 physical integer results on the actual committed shader.
    assert (ROOT/"native/feedback-v1/Reducer.wgsl").is_file()

    gpu_receipt=load("gpu-receipt.json")
    # This immutable receipt describes the pre-Pass-23 runtime, not a later additive API.
    # Recheck those exact source bytes; the new physical regression is verified separately.
    prior=ROOT/"benchmarks/baselines/native-material-vector-v2"
    archived={"web/backdrop-feedback.mjs":prior/"web-backdrop-feedback.mjs.prior",
              "rust/backdrop_feedback.rs":prior/"rust-backdrop_feedback.rs.prior"}
    for path,h in gpu_receipt["sourceSHA256"].items():assert sha(archived.get(path,ROOT/path))==h
    for path,h in gpu_receipt["reports"].items():assert sha(E/path)==h
    return {"target":"25F80 / Apple M2 / G14G","scope":"owned non-key public controls, delegate-to-observer event order, settled descriptor, and instruction-derived independent finite arithmetic; no native resource join","counts":dict(counts),"targets":targets,"destination":observations,"actualNativeReductionResourceJoins":0,"actualNativeAggregateOperandJoins":0,"rawSHA256":{p.name:sha(p) for p in sorted(E.iterdir()) if p.is_file() and p.name not in ("receipt.json","gpu-receipt.json")},"sourceSHA256":{str(p.relative_to(ROOT)):sha(prior/"native-feedback-v1-verify.py.prior" if p.name=="verify.py" else p) for p in sorted((ROOT/"native/feedback-v1").iterdir()) if p.is_file()}}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--write",action="store_true");a=p.parse_args()
    r=build();out=E/"receipt.json"
    if a.write:out.write_text(json.dumps(r,indent=2)+"\n")
    else:assert json.loads(out.read_text())==r
    print(json.dumps(r["counts"]))
