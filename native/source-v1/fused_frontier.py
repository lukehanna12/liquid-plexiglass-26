"""Diagnostic competing continuous/quantized intermediate mip-generation candidates.
Not a qualified native generator; all nonzero residuals remain retained.
"""
import json,math,struct,collections,itertools,gzip,argparse
from pathlib import Path
E=Path(__file__).resolve().parents[2]/"evidence/qualification/native-source-v1"
result={}
def f32(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def half(x):return struct.unpack('<e',struct.pack('<e',x))[0]
def halfaway(x):
 if x==0:return 0.
 a=abs(x);q=2**max(-24,math.floor(math.log2(a))-10)
 return math.copysign(math.floor(a/q+.5)*q,x)
def decode(x):return x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4
def encode(x):return x*12.92 if x<=.0031308 else 1.055*x**(1/2.4)-.055
def axis(i,w,dw,q):
 z=max(0,min(w-1,(i+.5)*w/dw-.5));a=math.floor(z)
 f=z-a
 if q:f=round(f*256)/256
 return a,min(a+1,w-1),f
def step(a,w,h,q,precision):
 dw=max(1,w//2);dh=max(1,h//2);o=[]
 for y in range(dh):
  y0,y1,fy=axis(y,h,dh,q)
  for x in range(dw):
   x0,x1,fx=axis(x,w,dw,q)
   for c in range(4):
    v=sum(a[(yy*w+xx)*4+c]*t for yy,xx,t in [(y0,x0,(1-fy)*(1-fx)),(y0,x1,(1-fy)*fx),(y1,x0,fy*(1-fx)),(y1,x1,fy*fx)])
    o.append(precision(v))
 return o,dw,dh
for split in range(2):
 d=collections.defaultdict(collections.Counter)
 for r in map(json.loads,gzip.decompress((E/f"mip-{split}.jsonl.gz").read_bytes()).splitlines()):
  fmt=r['format'];w0,h0=r['width'],r['height'];l=r['levels'];base=list(x[0] for x in struct.iter_unpack('<e' if fmt==115 else '<B',bytes.fromhex(l[0]['hex'])))
  for q0,q1,mode,store in itertools.product([False,True],[False,True],['real','f32','half','halfAway'],['even','away']):
   if fmt==115 and mode=='half' and store=='away':continue
   if fmt!=115 and store=='away':continue
   a=[decode(v/255) if i%4<3 and fmt==81 else v if fmt==115 else v/255 for i,v in enumerate(base)]
   if fmt==81 and mode=='halfAway':continue
   w,h=w0,h0
   prec={'real':lambda x:x,'f32':f32,'half':half,'halfAway':halfaway}[mode]
   k=(q0,q1,mode,store)
   for i in range(1,len(l)):
    a,w,h=step(a,w,h,q0 if i==1 else q1,prec)
    exp=[v[0] for v in struct.iter_unpack('<e' if fmt==115 else '<B',bytes.fromhex(l[i]['hex']))]
    if fmt==115:val=[half(v) if store=='even' else halfaway(v) for v in a]
    elif fmt==81:val=[round((encode(v) if j%4<3 else v)*255) for j,v in enumerate(a)]
    else:val=[round(v*255) for v in a]
    if i>1:
     d[fmt][k]+=sum(x!=y for x,y in zip(exp,val))
 for f,v in d.items():result[f"{split}/{f}"]={"|".join(map(str,k)):n for k,n in sorted(v.items())}

p=argparse.ArgumentParser();p.add_argument("--write",action="store_true");a=p.parse_args()
path=E/"fused-frontier.json"
if a.write:path.write_text(json.dumps(result,indent=2)+"\n")
else:assert result==json.loads(path.read_text())
print(json.dumps({k:min(v.values()) for k,v in result.items()}))
