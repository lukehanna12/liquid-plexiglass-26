from pathlib import Path
import json,gzip,struct,collections,math,itertools
W=Path(__file__).resolve().parents[2]/'evidence/qualification/native-residual-discriminator-v1-supplement';R=Path(__file__).resolve().parents[2];E=R/'evidence/qualification/native-display-edr-v1'
rows=json.loads(gzip.decompress((W/'p3-controls.json.gz').read_bytes()));lookup={(r['seed'],r['tag'],r['mode']):r for r in rows}
def f(w):return struct.unpack('<f',struct.pack('<I',w))[0]
def fw(x):return struct.unpack('<I',struct.pack('<f',x))[0]
def f32(x):return f(fw(x))
def hw(v):return struct.unpack('<H',struct.pack('<e',v))[0]
def hv(v):return struct.unpack('<e',struct.pack('<H',v))[0]
def h(x):return hv(hw(x))
def tz(x):
 w=hw(x);return w-int(abs(hv(w))>abs(x))
counts=collections.defaultdict(collections.Counter)
def add(name,seed,want,got):
 counts[name]['history' if seed<2 else 'heldout']+=sum(a!=b for a,b in zip(want,got))
detail=[]
for seed in range(4):
 for tag in (2,4):
  row=lookup[seed,tag,0];pre=lookup[seed,tag,5];untoned=lookup[seed,tag,6]['frames'][1]
  for i,want in enumerate(row['frames'][1]):
   s=list(map(f,row['operands'][i]['sent']));p=list(map(f,pre['operands'][i]['sent']));sb=list(map(f,row['operands'][i]['srgbBitmap']));pb=list(map(f,row['operands'][i]['p3Bitmap']));a=s[3]
   if not a:continue
   # Ratio from independent bitmap, selecting max-magnitude input lane, no fit to mounted output.
   k=max(range(3),key=lambda j:abs(s[j]));ratio=f32(sb[k]/f32(s[k]*a))
   kp=max(range(3),key=lambda j:abs(p[j]));pr=f32(pb[kp]/f32(p[kp]*a))
   for n,q in [('ratioSRGB',ratio),('ratioP3',pr)]:
    for premul in (False,True):
     for round_src in (False,True):
      for round_ratio in (False,True):
       for inter in (False,True):
        if premul:base=[f32(x*a) for x in p[:3]];post=1
        else:base=p[:3];post=a
        if round_src:base=list(map(h,base))
        r=h(q) if round_ratio else q
        pred=[f32(x*r) for x in base]
        if inter:pred=list(map(h,pred))
        pred=[hw(f32(x*post)) for x in pred]+[hw(a)]
        add(str((n,premul,round_src,round_ratio,inter)),seed,want,pred)
   for n,pred in [('p3bitmap',list(map(hw,pb))),('p3bitmapTowardZero',list(map(tz,pb))),('untonedHalfTimesRatio',[hw(hv(x)*ratio) for x in untoned[i][:3]]+[hw(a)]),('untonedHalfTimesHalfRatio',[hw(hv(x)*h(ratio)) for x in untoned[i][:3]]+[hw(a)])]:add(n,seed,want,pred)
   if list(map(hw,pb))!=want:detail.append(dict(seed=seed,tag=tag,i=i,source=s,converted=p,ratio=ratio,p3Ratio=pr,untoned=untoned[i],native=want,bitmap=list(map(hw,pb))))
out=sorted([(n,v['history'],v['heldout']) for n,v in counts.items()],key=lambda x:x[1]+x[2])
print(json.dumps(dict(ranked=out[:20],detail=detail),separators=(',',':')))
assert json.loads((W/'p3-arithmetic.json').read_text())==json.loads(json.dumps(dict(ranked=out,detail=detail)))
