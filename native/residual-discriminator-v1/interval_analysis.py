import sys
from pathlib import Path
import sys,json,gzip,struct,collections,math,inspect,fractions
W=Path(sys.argv[1]).resolve();R=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(R/'native/spatial-frame-v1'))
import density as D,feedback as F
h,f,word,val=F.h,F.f,F.word,F.val
C=json.loads(gzip.decompress((W/'density-discriminator.json.gz').read_bytes()))
cs,ms,src=D.cases();cases={c['name']:c for c in cs}
# Determine half-cell constraints without choosing new coefficients.
from fractions import Fraction as Q
def cell(w):
 v=Q(val(w));a=Q(val(w-1)) if w&0x7fff else -Q(val(1));b=Q(val(w+1))
 return tuple(sorted(((v+a)/2,(v+b)/2)))
def interval(w,x):
 if x==0:return (None,None) if w in (0,0x8000) else (Q(1),Q(0))
 lo,hi=cell(w);return tuple(sorted((lo/Q(x),hi/Q(x))))
def intersect(ints):
 lows=[a for a,b in ints if a is not None];highs=[b for a,b in ints if b is not None]
 lo=max(lows,default=Q(0));hi=min(highs,default=Q(100))
 return lo,hi
E=R/'evidence/qualification/native-display-edr-v1'
read=lambda n:[json.loads(l) for l in gzip.decompress((E/(n+'.jsonl.gz')).read_bytes()).splitlines()]
fv=lambda w:struct.unpack('<f',struct.pack('<I',w))[0]
out=[];counts=collections.Counter()
for seed in range(2):
 b=read(f'bitmap-{seed}-a');B={(r['space'],r['index'],r['source'],r['actual']):list(map(fv,r['words'])) for r in b}
 for tag in (2,4):
  p3=next(r for r in read(f'mounted-{seed}-a') if r['dest']==1 and r['tag']==tag and r['tone']==1)
  sr=next(r for r in read(f'mounted-{seed}-a') if r['dest']==0 and r['tag']==tag and r['tone']==1)
  for j,p in enumerate(p3['frames'][1]):
   a=p3['states'][j]['rgba'][3];rgb=p3['states'][j]['rgba'][:3];co=p3['converted'][j][:3]
   if a==0:continue
   A=intersect([interval(w,Q(x)*Q(a)) for x,w in zip(co,p)])
   B0=intersect([interval(w,Q(x)*Q(a)) for x,w in zip(rgb,sr['frames'][1][j])])
   common=intersect([A,B0])
   counts['nonzeroAlpha']+=1;counts['p3Empty']+=A[0]>A[1];counts['sRGBEmpty']+=B0[0]>B0[1];counts['combinedEmpty']+=common[0]>common[1]
   out.append(dict(seed=seed,tag=tag,index=j,p3Interval=list(map(str,A)),srInterval=list(map(str,B0)),combined=list(map(str,common)),p3Empty=A[0]>A[1],combinedEmpty=common[0]>common[1]))
print(json.dumps(dict(counts=counts,empty=[r for r in out if r['p3Empty'] or r['combinedEmpty']]),separators=(',',':')))
# At zero crossing: compare native alpha cell to coverage interval implied by already predicted tap sum and atten.
body=inspect.getsource(F.fg.evaluate)
needle="    return [h(v*h(h(w*h(c['edr']))*a)) for v,w in zip(acc,[.5,.333251953125,.5])]+[a]"
assert needle in body
g=dict(F.fg.evaluate.__globals__);exec(body.replace(needle,'    return acc,coverage,opacity,atten'),g)
details=[]
for r in C['detail']:
 if r['kind']!='foreground':continue
 c=cases[r['name']];s=c['stages'][r['stage']];n=c['sources'][0];l=F.predict(ms[n],src[n+'.bin'])
 p=r['point'];acc,coverage,op,atten=g['evaluate'](s,l[0],p,sampler=lambda src,uv:F.sample([src],uv,0))
 # No inference of a particular hidden value. Find all adjacent intermediate alpha half cells compatible with native final alpha.
 want=r['fragment'][3];base=word(h(f(f(f(op*F.fg.SEVENTH)*coverage)*acc[3])))
 good=[w for w in range(base-4,base+5) if word(h(val(w)*atten))==want]
 ranges=[interval(w,Q(acc[3])*Q(op)*Q(F.fg.SEVENTH)) for w in good]
 details.append(dict(case=r['name'],x=r['x'],y=r['y'],coverage=coverage,atten=atten,accAlpha=acc[3],nativeAlpha=want,predictedAlpha=r['predicted'][3],compatibleIntermediateHalfWords=good,coverageIntervals=[[float(a),float(b)] for a,b in ranges]))
print('coverage',json.dumps(details,separators=(',',':')))
(W/'interval-analysis.json').write_text(json.dumps(dict(p3=dict(counts=counts,rows=out),foreground=details),separators=(',',':')))
