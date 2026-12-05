"""Exact repeatability checks for the admitted environment and geometry domain.

Full graph equality is a distinct, stronger check. The original and subsequent
raw captures remain intact; only observed automatic material operands and
two probe-name metadata strings are outside the admitted repeatability scope.
"""
import collections,gzip,hashlib,json,math
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
DATA=ROOT/"evidence/qualification/native-environment"
RECAP=DATA/"recapture"
# Named residual leaves, not blanket filtering of matrices or whole layers.
AUTO_LEAVES={
 ("inputFaceColorMatrixBlack",),
 ("inputFaceColorMatrixWhite",),
 ("inputFaceColorMatrixFillColor","components",3),
 ("inputShadowColorMatrixFillColor","components",3),
}

def sha(b):return hashlib.sha256(b).hexdigest()
def differences(a,b,p=()):
 if type(a)!=type(b):
  yield p,a,b
 elif isinstance(a,dict):
  for k in sorted(a.keys()|b.keys()):
   if k not in a or k not in b:yield p+(k,),a.get(k),b.get(k)
   else:yield from differences(a[k],b[k],p+(k,))
 elif isinstance(a,list):
  if len(a)!=len(b):yield p+("length",),len(a),len(b)
  for i,(x,y) in enumerate(zip(a,b)):yield from differences(x,y,p+(i,))
 elif a!=b:
  yield p,a,b

def compare(name,original,fresh,*,allow_compiler_name=False,strict=False):
 a=list(map(json.loads,original.splitlines()))
 b=list(map(json.loads,fresh.splitlines()))
 assert len(a)==len(b)==(192 if name=="mounted" else 64),name
 paths=collections.Counter(); rows=[]; auto_rows=[]
 for x,y in zip(a,b):
  assert x["id"]==y["id"],name
  diffs=list(differences(x,y)); auto=False
  if diffs:rows.append(x["id"])
  for p,v,w in diffs:
   if allow_compiler_name and name=="mounted" and p in (("graph",0,"extra","name"),("graph",13,"extra","name")):
    assert isinstance(v,str) and v.count("V7mounted")==1 and w==v.replace("V7mounted","V4main"),(name,x["id"],p,v,w)
   elif len(p)>=6 and p[0]=="graph" and isinstance(p[1],int) and p[2]=="filters" and isinstance(p[3],int) and p[4]=="inputs" and p[5:] in AUTO_LEAVES:
    assert x["graph"][p[1]]["filters"][p[3]]["type"]==y["graph"][p[1]]["filters"][p[3]]["type"]=="glassBackground"
    assert type(v) in (int,float) and type(w) in (int,float) and math.isfinite(v) and math.isfinite(w)
    auto=True
   else:raise AssertionError(("unqualified repeat discrepancy outside named residuals",name,x["id"],p,v,w))
   paths["/".join(map(str,p))]+=1
  if auto:auto_rows.append(x["id"])
 if strict:assert not rows,("full graph equality not established",name,rows)
 return {"contexts":len(a),"exactRows":len(a)-len(rows),"changedRows":rows,"automaticMaterialRows":auto_rows,"paths":dict(sorted(paths.items()))}

def verify(batches):
 r=json.loads((RECAP/"receipt.json").read_text())
 assert r["target"]=="25F80 / Apple M2 / arm64"
 assert sha((DATA/"receipt.json").read_bytes())==r["originalReceiptSHA256"]
 for p,h in r["sources"].items():assert sha((ROOT/p).read_bytes())==h,p
 from settled_sources import source
 for n,p in (("mounted","MountedEnvironment.swift"),("appkit","AppKitEnvironment.swift")):
  assert sha(source(p).encode())==r["generatedSourceSHA256"][n]
 assert set(r["captures"])=={f"{n}-{m}-{i}.gz" for n in ("mounted","appkit") for m in ("unsettled","settled") for i in (1,2)}
 for p,c in r["captures"].items():
  raw=gzip.decompress((RECAP/p).read_bytes())
  assert sha(raw)==c["rawSHA256"],p
  name,mode,_=p.split("-")
  assert compare(name,batches[name],raw,allow_compiler_name=mode=="unsettled")==c["comparison"],p
 # Negative control: a qualified geometry lane must not be silently ignored.
 rows=list(map(json.loads,batches["mounted"].splitlines()))
 f=next(f for g in rows[0]["graph"] for f in g["filters"] if f["type"]=="glassBackground")
 f["inputs"]["inputRefractionDistance1"]+=0.125
 changed="\n".join(json.dumps(x) for x in rows).encode()
 try:compare("mounted",batches["mounted"],changed)
 except AssertionError:pass
 else:raise AssertionError("geometry mutation escaped repeat gate")
 return r
