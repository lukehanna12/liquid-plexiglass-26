"""Independent raw half target replay, source-to-face-to-tint and spatial scope."""
import argparse, collections, gzip, hashlib, json, math, struct, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/"native/tint-v2"))
import verify as v2
D=ROOT/"evidence/qualification/native-tint-v3"
H,W,h,F,FW,fword,words=v2.H,v2.W,v2.h,v2.F,v2.FW,v2.fword,v2.words
def load(p):return json.loads(p.read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def verify():
 grids=load(D/"grids.json")["runs"];assert len(grids)==16
 matrices=load(v2.D/"faces.json")
 counts=collections.Counter();rows=[];tsv=[]
 for run in grids:
  r,c=run["record"],run["config"];raw=gzip.decompress((D/run["frame"]).read_bytes());assert len(raw)==run["rawBytes"] and sha(raw)==run["rawSHA256"]
  assert not r["active"] and not r["key"] and r["size"]==[128,84] and r["format"]=="half"
  phase="discovery" if "-discover-" in run["name"] else "heldout";a=v2.alpha_of(c)
  rgba=r["resolvedTint"].get("hdr");head=r["resolvedTint"].get("headroom","nil")
  assert (rgba is None)==(a is None)
  if a is not None:assert FW(rgba[3])==a and FW(head)==F(c["headroom"])
  color=None if a is None else dict(linearRGBA=list(map(FW,rgba)),headroom=FW(head))
  orig=None if a is None else dict(space=c["tintSpace"],rgba=list(map(F,c["tint"])),factors=list(map(F,c["opacityFactors"])),headroom=F(c["headroom"]))
  ts=[f for f in r["tintFilters"] if f["backdropAware"] is True];vs=[f for f in r["tintFilters"] if f["backdropAware"] is not True]
  assert len(ts)==(len(r["rows"]) if a is not None else 0) and len(vs)==len(r["rows"])
  for f in ts:
   m=v2.neutral[r["scheme"]]["tintMatrix"];assert f["matrix"]==m[:144]+struct.pack("<f",a).hex()+m[152:] and f["opacity"]==1
  for f in vs:assert f["matrix"]==v2.neutral[r["scheme"]]["vibrancy"] and f["opacity"]==0
  m=matrices[r["style"]+"-"+r["scheme"]];w,ht=r["frameSize"]
  for i,(sample,f) in enumerate(zip(r["rows"],r["filters"])):
   x=i%r["columns"]*160;y=i//r["columns"]*116
   src=v2.pixel(raw,w,ht,x+4,y+58,8);out=v2.pixel(raw,w,ht,x+80,y+58,8)
   assert src==sample["outside"] and out==sample["center"]
   assert src==list(map(W,sample["source"]))+[0x3c00] and all((H(z)*32).is_integer() for z in src[:3])
   light=r["scheme"]=="light";reg=r["style"]=="regular"
   assert f["inputFaceColorMatrixWhite"]==F(.95 if light else .6 if reg else .8)
   assert f["inputFaceColorMatrixBlack"]==F(.5 if light and reg else .2 if light or reg else .05)
   assert f["inputFaceColorMatrixSaturation"]==1 and f["inputFaceOpacity"]==1
   assert f["fillRGBA"]==([0,0,0] if reg and not light else [1,1,1])+[F(.35 if reg else .1 if light else .05)]
   face=[]
   for j in range(3):
    v=0
    for k in range(3):v=h(v+m[j*5+k]*H(src[k]))
    face.append(W(max(-.75,min(1,h(v+m[j*5+4])))))
   face.append(0x3c00);assert v2.tint(r["scheme"],a,face)==out,(run["name"],i,face,out)
   opts=dict(style=r["style"],scheme=r["scheme"],active=False,size=[128,84],color=color,source=src)
   rows.append(dict(phase=phase,case=run["name"]+":"+str(i),options=opts,input=orig,expected=out))
   tsv.append(" ".join([phase,r["style"],r["scheme"],"128","84","-" if rgba is None else ",".join(rgba),head,words(src),words(out),"-" if orig is None else orig["space"],"-" if orig is None else ",".join(map(fword,orig["rgba"])),"-" if orig is None else ",".join(map(fword,orig["factors"]))]))
   counts[phase+("-face" if a is None else "-tint")]+=3
 assert dict(counts)=={"discovery-face":192,"discovery-tint":192,"heldout-face":240,"heldout-tint":240}
 totals=collections.defaultdict(lambda:[0,0]);bad=[];cache={}
 for k,run in enumerate(v2.load("dynamic.json")["runs"]):
  r,c=run["record"],run["config"];raw=v2.raw_of(run);a=v2.alpha_of(c);w,ht=r["frameSize"];sw,sh=r["size"];cw,ch=w//2,ht//6
  for row in range(6):
   for y in range(ch):
    dy=abs(y+.5-ch/2)
    for x in range(cw):
     dx=abs(x+.5-cw/2);dist=math.hypot(max(0,dx-(sw-sh)/2),dy)-sh/2
     if dist>-1:continue
     b=tuple(v2.pixel(raw,w,ht,x,y+row*ch,8));t=tuple(v2.pixel(raw,w,ht,x+cw,y+row*ch,8))
     if b[3]!=15360 or t[3]!=15360:continue
     key=(r["scheme"],a,b)
     if key not in cache:cache[key]=tuple(v2.tint(r["scheme"],a,b))
     p=cache[key];err=sum(u!=v for u,v in zip(p,t))
     for threshold in [-1,-2,-4,-8,-12,-16,-20]:
      if dist<=threshold:totals[str(threshold)][0]+=3;totals[str(threshold)][1]+=err
     if err:bad.append([k,row,x,y,b,t,p,err])
 assert totals["-1"]==[4771008,445] and totals["-2"]==[4576320,0]
 return rows,tsv,dict(target="25F80 / Apple M2",grids=16,counts=dict(counts),spatial=dict(totals),edgeResiduals=bad,scope="Confirmed inactive owned opaque encoded sRGB 1/32 lattice, 128x84 capsule center; spatial comparisons over supplied face only. No active hue or arbitrary source/edge claim.")
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("--write",action="store_true");args=p.parse_args();rows,tsv,r=verify()
 for name,data in [("replay.json",json.dumps(rows,indent=2)+"\n"),("replay.tsv","\n".join(tsv)+"\n"),("receipt.json",json.dumps(r,indent=2)+"\n")]:
  if args.write:(D/name).write_text(data)
  else:assert (D/name).read_text()==data,name
 print(json.dumps({k:v for k,v in r.items() if k!="edgeResiduals"}))
