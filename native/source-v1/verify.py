"""Owned source stage receipt: exact raw bytes, independently repeated full blit,
single-stage blits from observed parent words, and same-object samples.
The public resource does not establish native Glass source identity.
"""
import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
import struct
from collections import Counter
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/"evidence/qualification/native-source-v1"
def sha(b):return hashlib.sha256(b).hexdigest()
def parse(f):return [json.loads(l) for l in gzip.decompress(f.read_bytes()).splitlines()]
def words(b,fmt):return list(struct.unpack("<"+"H"*(len(b)//2),b)) if fmt==115 else list(b)
def build():
    counts=Counter()
    perFormat={}
    residuals={}
    fixtures=[]
    srgb=[]
    xr=[]
    batchStats={}
    xrStats={}
    sourcehash={}
    for split in range(2):
        p=E/f"mip-{split}.jsonl.gz";q=E/f"stages-{split}.jsonl.gz"
        sourcehash[p.name]=sha(p.read_bytes());sourcehash[q.name]=sha(q.read_bytes())
        rows,stages=parse(p),parse(q)
        batchPath=E/f"batch-{split}.jsonl.gz"
        sourcehash[batchPath.name]=sha(batchPath.read_bytes())
        batch={a["label"]:a for a in parse(batchPath)}
        assert len(batch)==(90 if split==0 else 126)
        assert len(rows)==len(stages)==180
        assert len({r["label"] for r in rows})==180
        for r,s in zip(rows,stages):
            assert r["label"]==s["label"] and r["split"]==split
            assert r["device"]=="Apple M2"
            assert r["gpuStart"]>0 and r["gpuEnd"]>=r["gpuStart"]
            f=r["format"];assert f in (80,81,115)
            bpp=8 if f==115 else 4
            w,h=r["width"],r["height"]
            ls=r["levels"];assert len(ls)==r["levelCount"]==max(w,h).bit_length()
            assert r["allocatedBytes"]>0
            for i,a in enumerate(ls):
                assert (a["width"],a["height"])==(max(1,w>>i),max(1,h>>i))
                assert len(bytes.fromhex(a["hex"]))==a["width"]*a["height"]*bpp
            assert len(s["stages"])==len(ls)-1
            if r["label"] in batch:
                v=batch.pop(r["label"]);assert v["device"]=="Apple M2"
                assert len(v["partial"])==len(v["views"])==len(ls)-1
                x=batchStats.setdefault(str(f),Counter())
                x["cases"]+=1
                for j,part in enumerate(v["partial"],2):
                    assert len(part)==j-1
                    for i,level in enumerate(part,1):
                        assert level==ls[i]["hex"]
                        x["exactPartialPrefixLanes"]+=len(words(bytes.fromhex(level),f))
                for i,view in enumerate(v["views"],1):
                    a=words(bytes.fromhex(view),f);b=words(bytes.fromhex(ls[i]["hex"]),f)
                    assert len(a)==len(b)
                    x["viewVsFullResiduals"]+=sum(q!=p for q,p in zip(a,b))
                    if i==1 or v["views"][i-2]==ls[i-1]["hex"]:
                        assert view==s["stages"][i-1]["singleHex"]
                        x["exactMatchedParentViewLanes"]+=len(a)
            counts["ownedTextureCases"]+=1
            counts["nativeDimensions"]+=len(ls)
            stat=perFormat.setdefault(str(f),Counter())
            stat["cases"]+=1
            for i,t in enumerate(s["stages"],1):
                assert t["level"]==i
                a,b=ls[i-1],ls[i]
                full=bytes.fromhex(b["hex"])
                single=bytes.fromhex(t["singleHex"])
                repeat=bytes.fromhex(t["fullRepeatHex"])
                assert len(full)==len(single)==len(repeat)
                assert repeat==full
                vals=words(single,f);ref=words(full,f)
                stat["singleStageChannels"]+=len(vals)
                stat["repeatedFullChannels"]+=len(ref)
                ds=[(j,x,y) for j,(x,y) in enumerate(zip(vals,ref)) if x!=y]
                stat["fullVersusSingleResiduals"]+=len(ds)
                if ds:
                    residuals[f'{r["label"]}/{i}']={"count":len(ds),"first":list(ds[0]),"sha256":sha(json.dumps(ds,separators=(",",":")).encode())}
                if i==1:assert not ds
                cf=bytes.fromhex(t["centerFloatHex"])
                assert len(cf)==len(vals)*4
                if f in (80,115):
                    # Independent reference to the public return conversion:
                    # exact f32 stored value *255 in binary64, nearest-even;
                    # native half texture Float32 return is an exact binary16.
                    for j,v in enumerate(vals):
                        c=j%4 if f==115 else (2,1,0,3)[j%4]
                        value=struct.unpack_from("<f",cf,4*((j&~3)+c))[0]
                        if f==115:
                            b2=struct.unpack("<H",struct.pack("<e",value))[0]
                            assert b2==v
                        else:assert min(255,max(0,round(value*255)))==v
                    fixtures.append(" ".join(map(str,["B",split,f,a["width"],a["height"],a["hex"],t["singleHex"]])))
                if f==81:srgb.append(" ".join(map(str,["B",split,f,a["width"],a["height"],a["hex"],t["singleHex"],t["centerFloatHex"]])))
                stat["centerFloatReturnChannels"]+=len(vals)
            points=bytes.fromhex(s["pointHex"]);samples=bytes.fromhex(s["sampleFloatHex"])
            assert len(points)==len(samples)==128*16
            stat["explicitLodChannels"]+=128*4
            if f in (80,115):
                fixtures.append(" ".join(map(str,["S",split,f,w,h,len(ls),*[a["hex"] for a in ls],s["pointHex"],s["sampleFloatHex"]])))
            else:srgb.append(" ".join(map(str,["S",split,f,w,h,len(ls),*[a["hex"] for a in ls],s["pointHex"],s["sampleFloatHex"]])))
        assert not batch
    for split in range(2):
        p=E/f"xrblit-{split}.jsonl.gz";q=E/f"xrblit-repeat-{split}.jsonl.gz"
        sourcehash[p.name]=sha(p.read_bytes());sourcehash[q.name]=sha(q.read_bytes())
        rows=parse(p);assert rows==parse(q) and len(rows)==10
        inputs=parse(E/("encoded-heldout-1.jsonl.gz" if split else "encoded-1.jsonl.gz"))
        inputs={(a["format"],a["width"],a["height"]):a for a in inputs}
        for r in rows:
            fmt=r["format"];w,h=r["width"],r["height"];ls=r["levels"]
            assert fmt in (552,553) and r["heldout"]==bool(split)
            assert ls[0]==inputs[fmt,w,h]["levels"][0]
            stat=xrStats.setdefault(str(fmt),Counter());stat["cases"]+=1
            for i,level in enumerate(ls):
                assert (level["width"],level["height"])==(max(1,w>>i),max(1,h>>i))
                assert len(bytes.fromhex(level["hex"]))==level["width"]*level["height"]*8
            for i,t in enumerate(r["stages"],1):
                assert t["level"]==i and t["fullRepeatHex"]==ls[i]["hex"]
                a,b=ls[i-1],ls[i]
                single=bytes.fromhex(t["singleHex"]);full=bytes.fromhex(b["hex"])
                assert len(single)==len(full)
                vals=list(struct.iter_unpack("<H",single));ref=list(struct.iter_unpack("<H",full))
                assert all(v[0]&63==0 for v in vals+ref)
                stat["singleStageWords"]+=len(vals)
                stat["fullVersusSingleResiduals"]+=sum(v!=q for v,q in zip(vals,ref))
                assert len(bytes.fromhex(t["centerFloatHex"]))==len(vals)*4
                xr.append(" ".join(map(str,["B",split,fmt,a["width"],a["height"],a["hex"],t["singleHex"],t["centerFloatHex"]])))
            assert len(bytes.fromhex(r["pointHex"]))==len(bytes.fromhex(r["sampleFloatHex"]))==128*16
            xr.append(" ".join(map(str,["S",split,fmt,w,h,len(ls),*[a["hex"] for a in ls],r["pointHex"],r["sampleFloatHex"]])))
            stat["explicitLodLanes"]+=128*4
    encoded=[]
    for prefix,count in [('formats',5),('encoded',20),('encoded-heldout',20)]:
        p=E/f"{prefix}-1.jsonl.gz";q=E/f"{prefix}-2.jsonl.gz"
        sourcehash[p.name]=sha(p.read_bytes());sourcehash[q.name]=sha(q.read_bytes())
        aa,bb=parse(p),parse(q)
        assert len(aa)==len(bb)==count
        for a,b in zip(aa,bb):
            assert a["device"]==b["device"]=="Apple M2"
            assert a["gpuEnd"]>=a["gpuStart"]>0 and b["gpuEnd"]>=b["gpuStart"]>0
            assert {k:v for k,v in a.items() if k not in ("gpuStart","gpuEnd")}=={k:v for k,v in b.items() if k not in ("gpuStart","gpuEnd")}
            f=a["format"];w=a["width"];h=a.get("height",1)
            if prefix=="formats":
                ls=[a["sourceHex"]]
                pts=b"".join(struct.pack("<4f",u,v,0.,0.) for u,v in struct.iter_unpack("<2f",bytes.fromhex(a["pointHex"])))
            else:
                ls=[l["hex"] for l in a["levels"]];pts=bytes.fromhex(a["pointHex"])
                for i,l in enumerate(a["levels"]):assert (l["width"],l["height"])==(max(1,w>>i),max(1,h>>i))
            assert len(bytes.fromhex(a["floatHex"]))==len(pts)
            assert len(bytes.fromhex(a["halfHex"]))==len(pts)//2
            for i,l in enumerate(ls):assert len(bytes.fromhex(l))==max(1,w>>i)*max(1,h>>i)*(8 if f>=552 or f==115 else 4)
            encoded.append(" ".join(map(str,["E",prefix,f,w,h,len(ls),*ls,pts.hex(),a["floatHex"],a["halfHex"]])))
            counts["encodedRepeatedFloatLanes"]+=len(pts)//4
            counts["encodedRepeatedHalfLanes"]+=len(pts)//4
    data=("\n".join(fixtures)+"\n").encode()
    xr_data=("\n".join(xr)+"\n").encode()
    srgb_data=("\n".join(srgb)+"\n").encode()
    encoded_data=("\n".join(encoded)+"\n").encode()
    receipt={"target":"25F80 / Apple M2 / G14G","scope":"owned public blit and sampler, not Glass internal resource; fused mip chain generation and native Glass resource selection remain unqualified",**dict(counts),"formats":{k:dict(v) for k,v in perFormat.items()},"fullVersusSingleResiduals":residuals,"fixturesSHA256":sha(data),"encodedFixturesSHA256":sha(encoded_data),"srgbFixturesSHA256":sha(srgb_data),"xrFixturesSHA256":sha(xr_data),"batch":{k:dict(v) for k,v in batchStats.items()},"xr":{k:dict(v) for k,v in xrStats.items()},"rawSHA256":sourcehash,"sourceSHA256":{p.name:sha(p.read_bytes()) for p in sorted(Path(__file__).parent.glob("*.swift"))},"actualNativeGlassResourceJoins":0}
    import re
    js=(ROOT/"web/output-color.mjs").read_text()
    wgsl=(ROOT/"web/bgra8-trilinear.wgsl").read_text()
    for name,shader,count in [("BGRA8_SRGB_THRESHOLDS","srgbStoreThresholds",255),("XR_SRGB_THRESHOLDS","xrStoreThresholds",639)]:
        a=re.search(r"const "+name+r"=Object.freeze\(\[(.*?)\]\);",js,re.S)
        b=re.search(r"const "+shader+r"=array<u32,"+str(count)+r">\((.*?)\);",wgsl,re.S)
        assert a and b and len(re.findall(r"\d+",a.group(1)))==count
        assert re.findall(r"\d+",a.group(1))==re.findall(r"\d+",b.group(1))
    return data,encoded_data,srgb_data,xr_data,receipt
def main():
    p=argparse.ArgumentParser();p.add_argument("--write",action="store_true");a=p.parse_args()
    data,encoded_data,srgb_data,xr_data,r=build()
    if a.write:
        (E/"vectors.txt").write_bytes(data)
        (E/"encoded-vectors.txt").write_bytes(encoded_data)
        (E/"srgb-vectors.txt").write_bytes(srgb_data)
        (E/"xr-vectors.txt").write_bytes(xr_data)
        (E/"receipt.json").write_text(json.dumps(r,indent=2)+"\n")
    else:
        assert (E/"vectors.txt").read_bytes()==data
        assert (E/"encoded-vectors.txt").read_bytes()==encoded_data
        assert (E/"srgb-vectors.txt").read_bytes()==srgb_data
        assert (E/"xr-vectors.txt").read_bytes()==xr_data
        assert json.loads((E/"receipt.json").read_text())==r
    gpu=json.loads((E/"gpu-receipt.json").read_text())
    report=json.loads((E/"apple-webgpu.json").read_text())
    assert gpu["reportSHA256"]==sha((E/"apple-webgpu.json").read_bytes())
    assert report["adapter"]["vendor"]=="apple" and not report["adapter"]["isFallbackAdapter"]
    assert sum(report["counts"].values())==gpu["comparisons"]==874552
    # Preserve the immutable Pass 12 GPU receipt. These two sources acquired
    # new qualified binding consumers in Pass 17 V2, so their historical
    # hashes must resolve against the exact pre-V2 layer, not the new files.
    prior={name:"benchmarks/baselines/native-binding-v2/"+name.replace("/","-")+".prior"
           for name in ("rust/air_optics.rs","web/air-optics.wgsl")}
    # Pass 31 adds an explicit attachment encoder without altering the
    # historical source-path receipt. Verify its exact retained source layer.
    prior["web/output-color.mjs"]="benchmarks/baselines/native-output-boundary-v1/web-output-color.mjs.prior"
    # Package-wide lossless sampling shares invariant operands without
    # modifying the historical GPU receipt or its original source hashes.
    for name in ("web/half-sampler.mjs","web/bgra8-sampler.mjs","web/air-mip-source.mjs"):
        prior[name]="benchmarks/baselines/package-performance/"+name.replace("/","-")+".prior"
    prior["rust/half_sampler.rs"]="benchmarks/baselines/shared-rust-sampling/rust-half_sampler.rs.prior"
    for name,h in gpu["sourceSHA256"].items():
        assert sha((ROOT/prior.get(name,name)).read_bytes())==h,name
    print(json.dumps({k:v for k,v in r.items() if k not in ("fullVersusSingleResiduals","sourceSHA256","rawSHA256")}))
if __name__=="__main__":main()
