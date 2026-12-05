"""Independent public mounted shape route replay; no private flags inferred."""
import argparse, collections, gzip, hashlib, json, math, pathlib, struct, subprocess, tempfile
from cases import cases, matched
ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=ROOT/"evidence/qualification/native-public-shape-routes"
BATCHES=[("discovery",lambda:cases(7011,84)),("matched",matched),("confirmation",lambda:cases(719093,280))]
ROUTES=["rectangle","capsule","circle","continuous","circular","uneven","triangle","circularCapsule","equalUneven","circularUneven","rectangle","circle","continuous","capsule"]
def digest(b):return hashlib.sha256(b).hexdigest()
def word(v):return struct.pack(">d",v).hex()
def words(v):return ",".join(map(word,v))
def read(batch,side):
    raw=gzip.decompress((DATA/f"{batch}-{side}.jsonl.gz").read_bytes())
    return raw,[json.loads(x) for x in raw.splitlines()]
def predict(c,b):
    shape=c["shape"]; radius=c["radius"]; x,y,w,h=b; d=min(w,h)
    content=shape in (5,6,8,9)
    corner=0 if content or shape in (0,10) else d/2 if shape in (1,2,7,11,13) else min(radius,d/2)
    curve="continuous" if (shape in (3,12) and radius>0 or shape in (1,13) and d>0) else "circular"
    pos=[math.floor(x-8),math.floor(y-8)] if content else [x,y]
    extent=[math.ceil(b[k]+b[k+2]+8)-pos[k] for k in (0,1)] if content else [w,h]
    im=dict(type="__NSCFType",width=2*extent[0],height=2*extent[1],bytesPerRow=8*extent[0],bitsPerComponent=10,bitsPerPixel=32,alphaInfo=6,colorSpace="kCGColorSpaceSRGB") if content else None
    return dict(bounds=[0,0,*extent],position=pos,radius=corner,curve=curve,contentsScale=2 if content else 1,mode="contents" if content else "bounds",operation="union",one=-min(20,max(2,(.25 if c["style"]=="regular" else .36)*d)) if content else 1,zero=8 if content else 0,image=im)
def compute():
    rows=[]; receipts={}; total=collections.Counter()
    for batch,generate in BATCHES:
        inp,cs=read(batch,"input");raw,ns=read(batch,"native")
        assert cs==list(generate()) and len(cs)==len(ns)
        counts=collections.Counter()
        for i,(c,n) in enumerate(zip(cs,ns)):
            assert c["id"]==n["id"]==i and not n["active"] and not n["key"]
            assert len(n["elements"])==len(n["backdrops"])==1
            e=n["elements"][0]; b=n["backdrops"][0]; p=predict(c,b)
            for k in ("bounds","position"): assert words(p[k])==words(e[k]),(batch,i,k,p,e)
            for k in ("radius","one","zero"): assert word(p[k])==word(e[k]),(batch,i,k,p,e)
            for k in ("curve","contentsScale","mode","operation","image"):assert p[k]==e[k],(batch,i,k,p,e)
            counts[e["mode"]]+=1
            if min(b[2:])==0:counts["empty_"+e["mode"]]+=1
            if e["image"] and e["one"]==-2:counts["one_floor"]+=1
            if e["image"] and e["one"]==-20:counts["one_cap"]+=1
            if e["image"] and e["bounds"]==[0,0,16,16]:counts["min_image"]+=1
            if c["shape"]>=10:counts["delegated"]+=1
            if c["shape"]==8:counts["equal_uneven"]+=1
            if c["width"]==0 or c["height"]==0:counts["zero_layout"]+=1
            im=e["image"]
            rows.append(" ".join([ROUTES[c["shape"]],c["style"],words(b),word(c["radius"]),e["mode"],e["curve"],words(e["bounds"]),words(e["position"]),word(e["radius"]),word(e["one"]),word(e["zero"]),str(e["contentsScale"]),"-" if im is None else ",".join(map(str,[im["width"],im["height"],im["bytesPerRow"],im["bitsPerComponent"],im["bitsPerPixel"],im["alphaInfo"],im["colorSpace"]]))]))
        if batch=="matched":
            for a,b in zip(ns[::2],ns[1::2]):
                assert a["elements"]==b["elements"] and a["backdrops"]==b["backdrops"]
            counts["matched_clip_pairs"]=len(ns)//2
        total.update(counts)
        receipts[batch]=dict(contexts=len(cs),input_sha256=digest(inp),native_sha256=digest(raw),counts=dict(counts))
    data=("\n".join(rows)+"\n").encode()
    receipt=dict(target="25F80 / Apple M2",scope="Owned inactive mounted public shape model-layer observations; no private source selection, capture pixels or arbitrary Path classification",
                 batches=receipts,counts=dict(total),contexts=len(rows),exact_double_fields=len(rows)*9,
                 replay_sha256=digest(data),sources={p:digest((ROOT/p).read_bytes()) for p in ["native/radius/ShapeRoutes.swift","native/radius/cases.py","native/radius/verify.py"]})
    return receipt,data
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--write",action="store_true");ap.add_argument("--live",action="store_true");args=ap.parse_args()
    receipt,data=compute()
    if args.write:
        (DATA/"receipt.json").write_text(json.dumps(receipt,indent=2)+"\n")
        (DATA/"replay.tsv").write_bytes(data)
    else:
        assert receipt==json.loads((DATA/"receipt.json").read_text())
        assert data==(DATA/"replay.tsv").read_bytes()
    if args.live:
        assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
        assert subprocess.check_output(["sysctl","-n","machdep.cpu.brand_string"],text=True).strip()=="Apple M2"
        with tempfile.TemporaryDirectory(prefix="lp26-public-routes-") as tmp:
            d=pathlib.Path(tmp);exe=d/"routes"
            subprocess.run(["xcrun","swiftc","-module-name","LP26PublicShapeRoutes","-module-cache-path",str(d/"swift"),"-Xcc","-fmodules-cache-path="+str(d/"clang"),str(ROOT/"native/radius/ShapeRoutes.swift"),"-o",str(exe)],check=True)
            for b,_ in BATCHES:
                inp,_=read(b,"input");raw,_=read(b,"native")
                for _ in range(2):
                    assert subprocess.check_output([str(exe)],input=inp,timeout=120)==raw,b
    print(json.dumps(receipt))
if __name__=="__main__":main()
