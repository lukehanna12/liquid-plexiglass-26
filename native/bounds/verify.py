"""Replay owned CoreGraphics rectangle values. No private clip/source claim."""
import argparse
import collections
import gzip
import hashlib
import json
import math
import pathlib
import struct
import subprocess
import tempfile
from fractions import Fraction
from cases import cases, boundary_cases, edge_cases, fractional_cases

ROOT = pathlib.Path(__file__).resolve().parents[2]
DATA = ROOT / "evidence/qualification/native-public-rectangles"
NULL = [math.inf, math.inf, 0., 0.]
BATCHES = [
    ("discovery", lambda: cases(88391, 512)),
    ("confirmation", lambda: cases(916037, 2048)),
    ("boundary", boundary_cases),
    ("edge-confirm", lambda: edge_cases(7119031, 4096)),
    ("fractional", lambda: fractional_cases(2917037, 1024)),
    ("fractional-confirm", lambda: fractional_cases(83103711, 3072)),
]

def sha(b):
    return hashlib.sha256(b).hexdigest()

def words(v):
    return [struct.pack(">d", x).hex() for x in v]

def standard(a):
    x,y,w,h=a
    return [x+w if w<0 else x,y+h if h<0 else y,abs(w),abs(h)]

def intersection(a,b):
    lo=[max(a[k],b[k]) for k in range(2)]
    hi=[min(a[k]+a[k+2],b[k]+b[k+2]) for k in range(2)]
    return NULL if any(h<l for l,h in zip(lo,hi)) else lo+[h-l for l,h in zip(lo,hi)]

def union(a,b):
    lo=[min(a[k],b[k]) for k in range(2)]
    return lo+[max(a[k]+a[k+2],b[k]+b[k+2])-lo[k] for k in range(2)]

def fma(a,b,c):
    if (a==0 or b==0) and c==0:return a*b+c
    return float(Fraction(a)*Fraction(b)+Fraction(c))

def transform(a,t,fused=True):
    x,y,w,h=a
    A,B,C,D,X,Y=t
    def point(u,v):
        if fused:return (fma(A,u,C*v)+X,fma(B,u,D*v)+Y)
        return (A*u+C*v+X,B*u+D*v+Y)
    points=[point(u,v) for u in [x,x+w] for v in [y,y+h]]
    lo=list(map(min,zip(*points)))
    hi=list(map(max,zip(*points)))
    return lo+[h-l for l,h in zip(lo,hi)]

def predict(c):
    a,b=standard(c["a"]),standard(c["b"])
    x,y,w,h=a
    dx,dy=c["offset"]
    ix,iy=c["inset"]
    iw,ih=w-2*ix,h-2*iy
    p,q=transform(a,c["transform"]),transform(b,c["transform"])
    i=intersection(a,b)
    n=i==NULL
    l,t=math.floor(x),math.floor(y)
    intersects=all(a[k]==b[k] or (a[k]<b[k]+b[k+2] and b[k]<a[k]+a[k+2]) for k in range(2))
    pred=dict(standard=words(a),offset=words([x+dx,y+dy,w,h]),
              inset=words(NULL if iw<0 or ih<0 else [x+ix,y+iy,iw,ih]),
              intersection=words(i),union=words(union(a,b)),
              integral=words([l,t,math.ceil(x+w)-l,math.ceil(y+h)-t]),
              transformed=words(p),transformedIntersection=words(intersection(p,q)),
              transformedUnion=words(union(p,q)),intersectionNull=n,
              intersectionEmpty=n or i[2]==0 or i[3]==0,intersects=intersects,
              empty=w==0 or h==0)
    return pred,p,q

def rows(name,side):
    raw=gzip.decompress((DATA/f"{name}-{side}.jsonl.gz").read_bytes())
    return raw,[json.loads(line) for line in raw.splitlines()]

def tsv(c,n):
    fields=[",".join(words(c[k])) for k in ("a","b","transform")]
    for k in ("standard","intersection","union","transformed","transformedIntersection","transformedUnion"):
        fields.append("null" if n[k]==words(NULL) else ",".join(n[k]))
    fields.extend(str(int(n[k])) for k in ("intersects","intersectionEmpty"))
    return "\t".join(fields)

def compute():
    replay=[]
    receipts={}
    for batch,generate in BATCHES:
        inp,cs=rows(batch,"input")
        raw,ns=rows(batch,"native")
        assert cs==list(generate()) and len(cs)==len(ns)
        errors=collections.Counter()
        naive=collections.Counter()
        words_total=words_exact=flags_total=flags_exact=0
        empty=finite_nonintersecting=empty_intersects=0
        for j,(c,n) in enumerate(zip(cs,ns)):
            assert c["id"]==n["id"]==j
            pred,p,q=predict(c)
            assert set(n)==set(pred)|{"id"}
            for key,value in pred.items():
                assert value==n[key],(batch,j,key,value,n[key])
                if isinstance(value,list):
                    words_total+=len(value)
                    words_exact+=sum(x==y for x,y in zip(value,n[key]))
                else:
                    flags_total+=1
                    flags_exact+=value==n[key]
                if value!=n[key]:
                    errors[key]+=1
            if not n["intersectionNull"] and n["intersectionEmpty"]:
                empty+=1
            if not n["intersectionNull"] and not n["intersects"]:
                finite_nonintersecting+=1
            if n["intersectionEmpty"] and n["intersects"]:
                empty_intersects+=1
            replay.append(tsv(c,n))
            pp=transform(standard(c["a"]),c["transform"],False)
            qq=transform(standard(c["b"]),c["transform"],False)
            for key,v in (("transformed",pp),("transformedIntersection",intersection(pp,qq)),("transformedUnion",union(pp,qq))):
                if words(v)!=n[key]:naive[key]+=1
        receipts[batch]=dict(contexts=len(cs),input_sha256=sha(inp),native_sha256=sha(raw),
                             exact_words=words_exact,total_words=words_total,
                             exact_flags=flags_exact,total_flags=flags_total,
                             residual_rows_by_field=dict(errors),naive_transform_residual_rows_by_field=dict(naive),
                             finite_empty_intersection=empty,
                             finite_nonintersecting=finite_nonintersecting,
                             empty_but_intersects=empty_intersects)
    table=("\n".join(replay)+"\n").encode()
    result=dict(target="25F80 / Apple M2",scope="Owned public CGRect value observations; no private caller, clip space, GPU or texture selection proof",
                batches=receipts,replay_rows=len(replay),replay_sha256=sha(table),
                sources={p:sha((ROOT/p).read_bytes()) for p in ["native/bounds/PublicRectangles.swift","native/bounds/cases.py","native/bounds/verify.py"]})
    return result,table

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--write",action="store_true")
    p.add_argument("--live",action="store_true")
    args=p.parse_args()
    receipt,replay=compute()
    if args.write:
        (DATA/"receipt.json").write_text(json.dumps(receipt,indent=2)+"\n")
        (DATA/"replay.tsv").write_bytes(replay)
    else:
        assert receipt==json.loads((DATA/"receipt.json").read_text())
        assert replay==(DATA/"replay.tsv").read_bytes()
    if args.live:
        assert subprocess.check_output(["sw_vers","-buildVersion"],text=True).strip()=="25F80"
        assert subprocess.check_output(["uname","-m"],text=True).strip()=="arm64"
        assert subprocess.check_output(["sysctl","-n","machdep.cpu.brand_string"],text=True).strip()=="Apple M2"
        with tempfile.TemporaryDirectory(prefix="lp26-public-rect-") as tmp:
            d=pathlib.Path(tmp)
            exe=d/"rect"
            subprocess.run(["xcrun","swiftc","-module-name","LP26PublicRectangles",
                            "-module-cache-path",str(d/"swift"),"-Xcc","-fmodules-cache-path="+str(d/"clang"),
                            str(ROOT/"native/bounds/PublicRectangles.swift"),"-o",str(exe)],check=True)
            for b,_ in BATCHES:
                inp,_=rows(b,"input")
                raw,_=rows(b,"native")
                for _ in range(2):
                    assert subprocess.check_output([str(exe)],input=inp,timeout=60)==raw,b
    print(json.dumps(receipt))

if __name__=="__main__":
    main()
