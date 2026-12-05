"""Replay owned inactive positive tint from raw target words, not renderer output."""
import argparse, gzip, hashlib, json, math, struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
D=ROOT/"evidence/qualification/native-tint-v2"
def load(p): return json.loads((D/p).read_text())
def sha(b): return hashlib.sha256(b).hexdigest()
def F(x): return struct.unpack("<f",struct.pack("<f",x))[0]
def FW(s): return struct.unpack(">f",bytes.fromhex(s))[0]
def H(w): return struct.unpack("<e",struct.pack("<H",w))[0]
def W(x): return struct.unpack("<H",struct.pack("<e",x))[0]
def h(x): return H(W(x))
def words(v): return ",".join(f"{x:04x}" for x in v)
def fword(x): return struct.pack(">f",x).hex()
def write(p,v): (D/p).write_text(json.dumps(v,indent=2)+"\n")
neutral={x["scheme"]:x for x in json.loads((ROOT/"evidence/tint-graph-fixtures.json").read_text()) if x["style"]=="regular" and x["opacity"]==1}
def matrix(s): return struct.unpack("<20f",bytes.fromhex(neutral[s]["tintMatrix"]))
def tint(s,alpha,b):
 if alpha is None or h(alpha)==0:return list(b)
 a=h(alpha);inv=h(1-a);d=list(map(H,b));m=list(map(h,matrix(s)));out=[]
 for i in range(3):
  q=m[5*i:5*i+5];v=q[4]
  for j in (1,0,2):v=h(v+q[j]*d[j])
  out.append(W(h(v*a)+inv*d[i]))
 return out+[0x3c00]
def alpha_of(c):
 if c.get("tint") is None:return None
 a=F(c["tint"][3])
 for f in c.get("opacityFactors") or []:a=F(a*F(f))
 return a
def raw_of(run):
 raw=gzip.decompress((D/run["frame"]).read_bytes())
 assert sha(raw)==run["rawSHA256"] and len(raw)==run["rawBytes"]
 return raw
def pixel(raw,w,ht,x,y,stride):
 off=((ht-1-y)*w+x)*stride
 if stride==8:return list(struct.unpack_from("<4H",raw,off))
 return [raw[off+2],raw[off+1],raw[off],raw[off+3]]
def verify():
 grid=load("grids.json");dyn=load("dynamic.json")
 for p,d in grid["probes"].items():assert sha((D/p).read_bytes())==d
 assert sha((D/"DynamicTintJoin2.swift").read_bytes())==dyn["probeSHA256"]
 assert len(grid["runs"])==96 and len(dyn["runs"])==24
 cases={(r["series"],r["name"]):r for r in grid["runs"]}
 records=[];tsv=[];matrix_words=0;resolved=0;counts={"discovery":0,"heldout":0,"dynamic":0}
 residuals={"byte":[], "face":[], "previousByte":[]}
 controls=[]
 def add(phase,name,c,r,b,y):
  a=alpha_of(c)
  assert b[3]==y[3]==0x3c00 and all(-.75<=H(x)<=1 for x in b[:3])
  assert tint(r["scheme"],a,b)==y,(name,b,y,tint(r["scheme"],a,b))
  if "resolvedTint" in r:
   q=r["resolvedTint"];rgba=q.get("hdr");head=q.get("headroom","nil")
   assert (rgba is None)==(a is None)
   if rgba is not None: assert FW(rgba[3])==a
   if head!="nil":assert FW(head)==F(c["headroom"])
  else:
   # Discovery tint is explicit linear sRGB, no opacity modifiers/headroom.
   rgba=None if a is None else [fword(x) for x in c["tint"][:3]]+[fword(a)]
   head="nil"
  color=None if rgba is None else {"linearRGBA":[FW(x) for x in rgba],"headroom":None if head=="nil" else FW(head)}
  opt={"style":r["style"],"scheme":r["scheme"],"active":False,"size":r["size"],"color":color,"background":b}
  original=None if a is None else {"space":c.get("tintSpace") or "linear","rgba":[F(x) for x in c["tint"]],"factors":[F(x) for x in c.get("opacityFactors") or []],"headroom":None if c.get("headroom") is None else F(c["headroom"])}
  records.append({"phase":phase,"case":name,"options":opt,"input":original,"expected":y})
  tsv.append(" ".join([phase,r["style"],r["scheme"],str(int(r["size"][0])),str(int(r["size"][1])),"-" if rgba is None else ",".join(rgba),head,words(b),words(y),"-" if original is None else original["space"],"-" if original is None else ",".join(fword(x) for x in original["rgba"]),"-" if not original or not original["factors"] else ",".join(fword(x) for x in original["factors"])]))
  counts[phase]+=3
 def check_matrices(r,c,tint_count,vib_count):
  nonlocal matrix_words,resolved
  a=alpha_of(c);q=r["resolvedTint"]
  assert q["scheme"]==r["scheme"]
  if a is not None:
   assert FW(q["hdr"][3])==a and q["hdr"]==q["resolved"]
   resolved+=1
  else:assert "hdr" not in q
  ts=[f for f in r["tintFilters"] if f["backdropAware"] is True]
  vs=[f for f in r["tintFilters"] if f["backdropAware"] is not True]
  assert len(ts)==tint_count and len(vs)==vib_count
  for f in ts:
   assert a is not None and f["class"]=="CASDFLayer" and f["opacity"]==1 and f["clamp"] is None
   expected=neutral[r["scheme"]]["tintMatrix"][:144]+struct.pack("<f",a).hex()+neutral[r["scheme"]]["tintMatrix"][152:]
   assert f["matrix"]==expected
  for f in vs:
   assert f["class"]=="CASDFLayer" and f["opacity"]==0 and f["clamp"]==1
   assert f["matrix"]==neutral[r["scheme"]]["vibrancy"]
  matrix_words+=20*(len(ts)+len(vs))
 for run in grid["runs"]:
  c,r=run["config"],run["record"]
  assert not r["active"] and not r["key"] and r["size"]==[128,84]
  w,ht=r["frameSize"];stride=8 if r["format"]=="half" else 4
  raw=raw_of(run);assert len(raw)==w*ht*stride and len(r["rows"])==12 and len(r["filters"])==12
  for i,row in enumerate(r["rows"]):
   x=i%r["columns"]*160;y=i//r["columns"]*116
   assert pixel(raw,w,ht,x+4,y+58,stride)==row["outside"]
   assert pixel(raw,w,ht,x+80,y+58,stride)==row["center"]
   assert row["source"]==[c["colors"][i][v] for v in "rgb"]
  if run["series"]=="held-grid":check_matrices(r,c,12 if c["tint"] is not None else 0,12)
  st,sc,label,fmt=run["name"].split("-")
  base=cases[run["series"],f"{st}-{sc}-none-{fmt}"]["record"]
  if r["format"]=="half":
   for i,(b,y) in enumerate(zip(base["rows"],r["rows"])):
    assert b["outside"]==y["outside"] and b["source"]==y["source"]
    # Include nil explicitly to enforce graph absence / identity.
    add("discovery" if run["series"]=="half-grid" else "heldout",run["name"]+":"+str(i),c,r,b["center"],y["center"])
  elif label!="none":
   for i,(b,y) in enumerate(zip(base["rows"],r["rows"])):
    a=h(alpha_of(c));d=list(map(lambda x:h(x/255),b["center"][:3]));m=list(map(h,matrix(sc)))
    p=[]
    for j in range(3):
     q=m[5*j:5*j+5];v=q[4]
     for k in (1,0,2):v=h(v+q[k]*d[k])
     code=lambda x: min(255,max(0,math.floor(x+.5)))
     p.append(min(255,code(255*h(v*a))+code(b["center"][j]*(255-code(255*a))/255)))
    for j in range(3):
     if p[j]!=y["center"][j]:residuals["byte"].append([run["name"],i,j,p[j],y["center"][j]])
  if run["series"]=="half-grid" and label=="none" and fmt=="half":
   m=load("faces.json")[st+"-"+sc]
   for i,row in enumerate(r["rows"]):
    d=list(map(H,row["outside"]));out=[]
    for j in range(3):
     v=0
     for k in range(3):v=h(v+m[j*5+k]*d[k])
     out.append(W(max(-.75,min(1,h(v+m[j*5+4])))))
    for j in range(3):
     if out[j]!=row["center"][j]:residuals["face"].append([run["name"],i,j,out[j],row["center"][j]])
 for n,run in enumerate(dyn["runs"]):
  c,r=run["config"],run["record"]
  assert r["index"]==n and not r["active"] and not r["key"] and r["size"]==[c["width"],c["height"]]
  check_matrices(r,c,6,12)
  raw=raw_of(run);w,ht=r["frameSize"];cw,ch=c["cellWidth"],c["cellHeight"]
  assert len(raw)==w*ht*8 and len(r["rows"])==6 and len(r["filters"])==12
  for i,row in enumerate(r["rows"]):
   y=i*ch+ch//2
   for k,x in (("base",cw//2),("outside",4),("tinted",cw+cw//2),("tintedOutside",cw+4)):assert pixel(raw,w,ht,x,y,8)==row[k]
   assert row["outside"]==row["tintedOutside"]
   add("dynamic",str(n)+":"+str(i),c,r,row["base"],row["tinted"])
 rejected=load("rejected-dynamic.json")
 assert sha((D/"DynamicTintJoin.swift").read_bytes())==rejected["probeSHA256"]
 raw=gzip.decompress((D/"rejected-empty.bin.gz").read_bytes());assert not any(raw)
 assert len(rejected["runs"])==24
 for run in rejected["runs"]:assert sha(raw)==run["rawSHA256"] and len(raw)==run["rawBytes"]
 blend=load("blend.json");assert sha((D/"OwnedTintBlend.swift").read_bytes())==blend["probeSHA256"]
 for run in blend["runs"]:
  raw=raw_of(run)
  assert sha(raw)==run["repeatSHA256"] and run["repeatEqual"]
 # Retained byte candidate stays unqualified.
 for r in load("blend-rows.json"):
  a=h(r["alpha"]);m=list(map(h,matrix(r["scheme"])));d=[h(x/255) for x in r["dest"]];p=[]
  code=lambda x:min(255,max(0,math.floor(x+.5)))
  for j in range(3):
   q=m[5*j:5*j+5];v=q[4]
   for k in (1,0,2):v=h(v+q[k]*d[k])
   p.append(min(255,code(255*h(v*a))+code(r["dest"][j]*(255-code(255*a))/255)))
  for j in range(3):
   if p[j]!=r["expected"][j]:residuals["previousByte"].append([r["phase"],r["style"],r["scheme"],r["source"],j,p[j],r["expected"][j]])
 assert counts=={"discovery":576,"heldout":2304,"dynamic":432}
 assert [len(residuals[k]) for k in ("byte","face","previousByte")]==[11,9,9],{k:len(v) for k,v in residuals.items()}
 return records,"\n".join(tsv)+"\n",{"target":"25F80 / Apple M2 / G14G","scope":"Confirmed inactive opaque half-float center, already composed face, not active hue or native source resource identity","gridRuns":96,"dynamicPhases":24,"rejectedEmptyPhases":24,"exactRGBLanes":counts,"exactMatrixWords":matrix_words,"resolvedTintConfigurations":resolved,"cases":len(records),"residuals":residuals,"ownedMetalCandidateRuns":len(blend["runs"])}
def main():
 p=argparse.ArgumentParser();p.add_argument("--write",action="store_true");a=p.parse_args();rows,tsv,receipt=verify()
 if a.write:write("replay.json",rows);(D/"replay.tsv").write_text(tsv);write("receipt.json",receipt)
 else:assert rows==load("replay.json") and tsv==(D/"replay.tsv").read_text() and receipt==load("receipt.json")
 print(json.dumps({k:v for k,v in receipt.items() if k!="residuals"}))
if __name__=="__main__":main()
