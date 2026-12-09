from pathlib import Path
import json,gzip,struct,collections,math
W=Path(__file__).resolve().parents[2]/'evidence/qualification/native-residual-discriminator-v1-supplement'
rows=json.loads(gzip.decompress((W/'p3-controls.json.gz').read_bytes()));lookup={(r['seed'],r['tag'],r['mode']):r for r in rows}
def f(w):return struct.unpack('<f',struct.pack('<I',w))[0]
def hw(v):return struct.unpack('<H',struct.pack('<e',v))[0]
def hv(w):return struct.unpack('<e',struct.pack('<H',w))[0]
def interval(w):
 x=hv(w);u=w&0x7fff
 if u==0:return -2**-25,2**-25
 a=hv(u-1);b=hv(u+1);lo=(a+abs(x))/2;hi=(b+abs(x))/2
 return (-hi,-lo) if w&0x8000 else (lo,hi)
def factor_interval(base,want):
 lo,hi=0.,math.inf
 for x,w in zip(base,want):
  a,b=interval(w)
  if not x:
   if not a<=0<=b:return None
   continue
  a,b=sorted((a/x,b/x));lo=max(lo,a);hi=min(hi,b)
  if lo>hi:return None
 return lo,hi
out=[];stats=collections.Counter()
for seed in range(4):
 for tag in (2,4):
  row=lookup[seed,tag,0];pre=lookup[seed,tag,5];raw=lookup[seed,tag,6]['frames'][1]
  for i,w in enumerate(row['frames'][1]):
   s=list(map(f,row['operands'][i]['sent']));p=list(map(f,pre['operands'][i]['sent']));sb=list(map(f,row['operands'][i]['srgbBitmap']));pb=list(map(f,row['operands'][i]['p3Bitmap']));a=s[3]
   if not a:continue
   k=max(range(3),key=lambda j:abs(s[j]));ratio=sb[k]/(s[k]*a)
   rowout=dict(seed=seed,tag=tag,index=i,expectedRatio=ratio)
   for name,base in [('convertedFloat',[x*a for x in p[:3]]),('unmappedHalf',list(map(hv,raw[i][:3])))]:
    iv=factor_interval(base,w[:3]);rowout[name]=iv
    stats[name+'Cases']+=1
    if iv is None:stats[name+'ImpossibleScalar']+=1
    elif not iv[0]<=ratio<=iv[1]:stats[name+'BitmapFactorOutside']+=1
   out.append(rowout)
result=dict(counts=dict(stats),cases=out,scope='Closed half rounding intervals are conservative, not a proof of tie behavior. No fitted scalar is admitted.')
assert json.loads((W/'p3-factor-intervals.json').read_text())==json.loads(json.dumps(result))
print(json.dumps(result['counts']))
