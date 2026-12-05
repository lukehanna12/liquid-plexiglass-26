"""Independent replay of hidden native targets, including full uniform-source interiors.
No renderer output is used as an expected value. Earlier evidence remains immutable."""
import argparse, collections, gzip, hashlib, json, math, struct, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/"native/tint-v2"))
import verify as v2
D=ROOT/"evidence/qualification/native-tint-v4"
H,W,h,F,FW,fword,words=v2.H,v2.W,v2.h,v2.F,v2.FW,v2.fword,v2.words
def load(p):return json.loads(p.read_text())
def sha(b):return hashlib.sha256(b).hexdigest()
def code(x):return min(255,max(0,round(x*255)))
def diamond(x):
 g=h(h(h(x+x)+x)+x)
 v=h(x*.10546875);v=h(v+g*.07708740234375);v=h(v+g*.0902099609375)
 return h(v+g*.05633544921875)
def face(m,source,fmt,style):
 c=list(map(h,source))
 if fmt=="half":
  if style=="regular":c=[0 if x<H(0x068e) else x for x in c]
  c=list(map(diamond,c))
  if style=="clear":c=[0 if x<H(0x068e) else x for x in c]
 out=[]
 for j in range(3):
  a=0.
  for k in range(3):a=h(a+m[5*j+k]*c[k])
  out.append(max(-.75,min(1,h(a+m[5*j+4]))))
 return out
def tint(s,alpha,base,fmt):
 if fmt=="half":return v2.tint(s,alpha,[*map(W,base),0x3c00])
 d=[h(code(x)/255) for x in base]
 if alpha is None or h(alpha)==0:return [*map(code,d),255]
 m=list(map(h,v2.matrix(s)));a=h(alpha);inv=h(1-h(code(a)/255))
 out=[]
 for j in range(3):
  q=m[5*j:5*j+5];v=q[4]
  for k in (1,0,2):v=h(v+q[k]*d[k])
  src=h(code(h(v*a))/255)
  out.append(code(h(src+inv*d[j])))
 return out+[255]
def raw_of(r,key="frame"):
 b=gzip.decompress((D/r[key]).read_bytes())
 assert len(b)==r["rawBytes"] and sha(b)==r["rawSHA256"]
 return b
def spans(w,h,shape,t):
 cw,ch=w+32,h+32;r=min(w,h)/2 if shape in ("capsule","circle") else 12 if shape=="rounded" else 0
 for y in range(ch):
  dy=abs(y+.5-ch/2)
  if dy>h/2-t:continue
  if t>=r:mx=w/2-t
  else:
   dy=max(0,dy-(h/2-r));mx=w/2-r+math.sqrt(max(0,(r-t)**2-dy**2))
  lo=max(0,math.ceil(cw/2-mx-.5));hi=min(cw,math.floor(cw/2+mx-.5)+1)
  if hi>lo:yield y,lo,hi
def resolved_color(r,c):
 a=v2.alpha_of(c);q=r["resolvedTint"];rgba=q.get("hdr");head=q.get("headroom","nil")
 assert (rgba is None)==(a is None)
 if a is None:return None
 assert FW(rgba[3])==a and q["hdr"]==q["resolved"]
 if c.get("headroom") is not None:assert FW(head)==F(c["headroom"])
 return {"linearRGBA":list(map(FW,rgba)),"headroom":None if head=="nil" else FW(head)}
def static():
 d=load(D/"grids.json");assert sha((D/"HiddenProbe.swift").read_bytes())==d["probeSHA256"] and len(d["runs"])==348
 # The executable itself asserts non-visible, non-active and non-key state.
 assert "!win.isVisible" in (D/"HiddenProbe.swift").read_text()
 mats=load(v2.D/"faces.json");counts=collections.Counter();spatial=collections.defaultdict(lambda:[0,0,0]);examples=[];replay=[];tsv=[];geometry=set();matrix_words=0
 for run in d["runs"]:
  r,c=run["record"],run["config"];raw=raw_of(run);fmt=r["format"];st,sc=r["style"],r["scheme"];w,ht=r["frameSize"];sw,sh=r["size"];cw,ch=sw+32,sh+32;stride=8 if fmt=="half" else 4
  assert not r["active"] and not r["key"] and len(raw)==w*ht*stride
  assert len(r["rows"])==len(c["colors"])==len(r["filters"])
  assert [sw,sh]==[c["width"],c["height"]]
  geometry.add((fmt,st,r["shape"],sw,sh));a=v2.alpha_of(c);color=resolved_color(r,c)
  ts=[z for z in r["tintFilters"] if z["backdropAware"] is True];vs=[z for z in r["tintFilters"] if z["backdropAware"] is not True]
  assert len(ts)==(len(r["rows"]) if a is not None else 0) and len(vs)==len(r["rows"])
  for z in ts:
   m=v2.neutral[sc]["tintMatrix"];assert z["matrix"]==m[:144]+struct.pack("<f",a).hex()+m[152:] and z["opacity"]==1
  for z in vs:assert z["matrix"]==v2.neutral[sc]["vibrancy"] and z["opacity"]==0
  matrix_words+=20*(len(ts)+len(vs))
  region={t:list(spans(sw,sh,r["shape"],t)) for t in (1,2)}
  for i,(row,flt) in enumerate(zip(r["rows"],r["filters"])):
   x=i%c["columns"]*cw;y=i//c["columns"]*ch
   assert row["source"]==[c["colors"][i][k] for k in "rgb"]
   src=[*map(W,row["source"]),0x3c00] if fmt=="half" else [*map(code,row["source"]),255]
   assert row["outside"]==v2.pixel(raw,w,ht,x+4,y+ch//2,stride)
   expectedOutside=[0 if z<0x0400 else z for z in src[:3]]+[0x3c00] if fmt=="half" else src
   assert expectedOutside==row["outside"],(run["name"],i,src,row["outside"])
   assert row["center"]==v2.pixel(raw,w,ht,x+cw//2,y+ch//2,stride)
   light=sc=="light";reg=st=="regular"
   assert flt["inputFaceColorMatrixWhite"]==F(.95 if light else .6 if reg else .8)
   assert flt["inputFaceColorMatrixBlack"]==F(.5 if light and reg else .2 if light or reg else .05)
   assert flt["inputFaceColorMatrixSaturation"]==1 and flt["inputFaceOpacity"]==1
   assert flt["fillRGBA"]==([0,0,0] if reg and not light else [1,1,1])+[F(.35 if reg else .1 if light else .05)]
   # Derive exclusively from original specified source and graph parameters.
   out=tint(sc,a,face(mats[st+"-"+sc],row["source"],fmt,st),fmt)
   assert out==row["center"],(run["name"],i,out,row["center"])
   counts[run["series"]+"-"+fmt]+=3
   opt=dict(style=st,scheme=sc,active=False,size=[sw,sh],shape="rounded-rectangle" if r["shape"]=="rounded" else r["shape"],color=color,source=src)
   orig=None if a is None else dict(space=c.get("tintSpace") or "linear",rgba=list(map(F,c["tint"])),factors=list(map(F,c.get("opacityFactors") or [])),headroom=c.get("headroom"))
   replay.append(dict(case=run["name"]+":"+str(i),format=fmt,options=opt,expected=out,input=orig))
   tsv.append(" ".join([fmt,st,sc,opt["shape"],str(sw),str(sh),"-" if color is None else ",".join(map(fword,color["linearRGBA"])),"nil" if color is None or color["headroom"] is None else fword(color["headroom"]),words(src),words(out)]))
   exp=struct.pack("<4H",*out) if fmt=="half" else bytes([out[2],out[1],out[0],out[3]])
   for threshold,ss in region.items():
    res=spatial[fmt+"-"+str(threshold)]
    for yy,lo,hi in ss:
     off=((ht-1-(y+yy))*w+x+lo)*stride;n=hi-lo;res[0]+=3*n;buf=raw[off:off+n*stride]
     if buf==exp*n:continue
     for j in range(n):
      z=buf[j*stride:(j+1)*stride]
      if z==exp:continue
      actual=list(struct.unpack("<4H",z)) if fmt=="half" else [z[2],z[1],z[0],z[3]]
      er=sum(u!=v for u,v in zip(out[:3],actual[:3]));res[1]+=er;res[2]+=actual[3]!=out[3]
      if er and len(examples)<80:examples.append([run["name"],i,lo+j,yy,threshold,out,actual])
 assert all(v[1:]==[0,0] for k,v in spatial.items() if k.endswith("-2")),spatial
 return replay,tsv,dict(grids=len(d["runs"]),centerRGB=dict(counts),spatial=dict(spatial),edgeResidualExamples=examples,geometry=[list(g) for g in sorted(geometry)],matrixWords=matrix_words)
def old():
 mats=load(v2.D/"faces.json");g=load(v2.D/"grids.json")["runs"];by={(x["series"],x["name"]):x for x in g}
 counts=collections.Counter()
 for run in g:
  if run["series"]!="half-grid":continue
  r,c=run["record"],run["config"];fmt=r["format"];st,sc=r["style"],r["scheme"]
  if fmt=="half" and c.get("tint") is None:
   for row in r["rows"]:
    p=tint(sc,None,face(mats[st+"-"+sc],row["source"],fmt,st),fmt)
    assert p==row["center"],(run["name"],p,row["center"]);counts["priorHalfFaceRGB"]+=3
  elif fmt=="byte" and c.get("tint") is not None:
   for row in r["rows"]:
    p=tint(sc,v2.alpha_of(c),face(mats[st+"-"+sc],row["source"],fmt,st),fmt)
    assert p==row["center"],(run["name"],p,row["center"]);counts["priorByteRGB"]+=3
 for row in load(v2.D/"blend-rows.json"):
  p=tint(row["scheme"],F(row["alpha"]),[h(x/255) for x in row["dest"]],"byte")
  assert p[:3]==row["expected"],(row,p)
  counts["priorBytePairedRGB"]+=3
 return dict(counts)
flt=lambda w:struct.unpack('<f',struct.pack('<I',w))[0]
mad=lambda a,b,c:F(a*b+c)
lr,lg,lb,cbr,cbg,crg,crb,rr,gb,gr,bb=map(flt,[0x3e59b3d0,0x3f371759,0x3d93dd98,0xbdeab368,0xbec55326,0xbee88ce7,0xbd3b98c8,0x3fc9930c,0xbe3fd1dd,0xbeefadf3,0x3fed844d])
rbias,gbias,bbias=map(flt,[0xbf49930c,0x3ea7cb71,0xbf6d844d])
def matrix(white,black,sat,fill):
 white,black,sat=map(F,(white,black,sat))
 t=F(white-black);q=F(.5-.5*sat);u0=mad(sat,.5,q)
 a,b,c=[mad(t,k,0) for k in [lr,lg,lb]]
 u,v,w=[mad(sat,k,0) for k in [cbr,cbg,.5]]
 x,y,z=w,mad(sat,crg,0),mad(sat,crb,0)
 m=[mad(1,a,mad(rr,x,0)),mad(1,b,mad(rr,y,0)),mad(1,c,mad(rr,z,0)),0,mad(1,black,mad(rr,u0,rbias)),mad(1,a,mad(gb,u,mad(gr,x,0))),mad(1,b,mad(gb,v,mad(gr,y,0))),mad(1,c,mad(gb,w,mad(gr,z,0))),0,mad(1,black,mad(gb,u0,mad(gr,u0,gbias))),mad(1,a,mad(bb,u,0)),mad(1,b,mad(bb,v,0)),mad(1,c,mad(bb,w,0)),0,mad(bb,u0,mad(1,black,bbias)),0,0,0,1,0]
 m=[F(v*F(1-fill[3])) for v in m]
 for i in range(3):m[i*5+4]=F(m[i*5+4]+F(fill[i]*fill[3]))
 m[18]=F(m[18]+fill[3])
 return list(map(h,m))

def temporal():
 d=load(D/"temporal.json");assert sha((D/"TemporalProbe.swift").read_bytes())==d["probeSHA256"]
 assert len(d["frames"])==399
 replay=[];tsv=[];direct=collections.Counter();counts=collections.defaultdict(lambda:[0,0]);distinct=collections.defaultdict(set);errors=[];ownership=collections.Counter();prev=-1
 for r in d["frames"]:
  assert r["time"]>prev and not r["active"] and not r["key"] and not r["visible"];prev=r["time"]
  raw=raw_of(r,"frameFile");w,ht=r["frameSize"];assert len(raw)==w*ht*8
  ts=[f for f in r["tintFilters"] if f["backdropAware"] is True];ps=[f for f in r["presentationTintFilters"] if f["backdropAware"] is True]
  assert len(ts)==len(ps)==len(r["rows"])
  ph=r["phase"];distinct[ph].add(tuple(x for t in r["rows"] for x in t["tinted"]))
  for i,t in enumerate(r["rows"]):
   y=i*116+58
   assert t["outside"]==v2.pixel(raw,w,ht,4,y,8) and t["base"]==v2.pixel(raw,w,ht,80,y,8)
   assert t["tinted"]==v2.pixel(raw,w,ht,240,y,8) and t["tintedOutside"]==v2.pixel(raw,w,ht,164,y,8)
   assert ts[i]["matrix"]==ps[i]["matrix"]
   m=struct.unpack("<20f",bytes.fromhex(ts[i]["matrix"]));sc="light" if m[4]<0 else "dark"
   p=v2.tint(sc,m[18],t["base"]);er=sum(x!=y for x,y in zip(p,t["tinted"]))
   counts[str(ph)][0]+=3;counts[str(ph)][1]+=er
   # Distinguish actual animated operands of the two independent effects.
   a,b=r["filters"][2*i:2*i+2]
   ownership[str(ph)]+=a!=b
   if er:errors.append([r["frame"],i,p,t["tinted"],a["inputFaceColorMatrixWhite"],b["inputFaceColorMatrixWhite"]])
   # Each effect has its own resolved face state. Do not use a separate
   # untinted effect's output when it owns a different animation trajectory.
   for is_tint,src,out,fil in [(False,t["outside"],t["base"],a),(True,t["tintedOutside"],t["tinted"],b)]:
    style="regular" if ph<=3 else "clear"
    resolved=dict(white=fil["inputFaceColorMatrixWhite"],black=fil["inputFaceColorMatrixBlack"],saturation=fil["inputFaceColorMatrixSaturation"],premultipliedFill=[F(x*fil["fillRGBA"][3]) for x in fil["fillRGBA"][:3]]+[fil["fillRGBA"][3]])
    mat=matrix(resolved["white"],resolved["black"],resolved["saturation"],fil["fillRGBA"])
    alpha=m[18] if is_tint else None
    pred=tint(sc,alpha,face(mat,list(map(H,src[:3])),"half",style),"half")
    assert pred==out,(r["frame"],i,is_tint,pred,out)
    direct[str(ph)]+=3
    color=None if alpha is None else dict(linearRGBA=[*map(FW,r["resolvedTint"]["hdr"][:3]),alpha],headroom=None)
    # The public resolved tint RGB is unchanged throughout this experiment.
    # The alpha operand comes from the actual per-frame neutral matrix,
    # not the public endpoint readback.
    opt=dict(style=style,scheme=sc,active=False,size=[128,84],shape="capsule",color=color,source=src,resolvedFace=resolved)
    replay.append(dict(case=f"temporal:{r['frame']}:{i}:{int(is_tint)}",format="half",options=opt,expected=out,input=None))
    tsv.append(" ".join(["half",style,sc,"capsule","128","84","-" if color is None else ",".join(map(fword,color["linearRGBA"])),"nil",words(src),words(out),",".join(map(fword,[resolved["white"],resolved["black"],resolved["saturation"],*resolved["premultipliedFill"]]))]))
 assert counts["6"]==[342,222] and all(v[1]==0 for k,v in counts.items() if k!="6")
 return replay,tsv,dict(frames=len(d["frames"]),resolvedSourceToOutputRGB=dict(direct),pairedFaceRGB=dict(counts),distinctOutputs={str(k):len(v) for k,v in distinct.items()},differentFilterPairs=dict(ownership),residuals=errors)
def verify():
 rows,tsv,s=static()
 tr,tt,t=temporal()
 return rows+tr,tsv+tt,dict(target="25F80 / Apple M2 / G14G",static=s,priorResidualReplay=old(),temporal=t,scope="Owned invisible inactive opaque uniform encoded sRGB controls; full-coverage interior >=2 logical points for measured shapes. No arbitrary resource, active hue, native fringe or continuous clock proof. Temporal paired controls retain differing face ownership.")
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("--write",action="store_true");a=p.parse_args();rows,tsv,r=verify()
 for n,b in [("replay.json",json.dumps(rows,separators=(",",":"))+"\n"),("replay.tsv","\n".join(tsv)+"\n"),("receipt.json",json.dumps(r,indent=2)+"\n")]:
  if a.write:(D/n).write_text(b)
  else:assert (D/n).read_text()==b,n
 print(json.dumps({"static":{k:v for k,v in r["static"].items() if k!="edgeResidualExamples"},"prior":r["priorResidualReplay"],"temporal":{k:v for k,v in r["temporal"].items() if k!="residuals"}}))
