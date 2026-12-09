import sys
#!/usr/bin/env python3
from pathlib import Path
import sys,json,gzip,struct,collections,math,itertools,inspect
W=Path(sys.argv[1]).resolve();R=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(R/'native/spatial-frame-v1'))
import density as D,feedback as F
from math import fma
C=json.loads(gzip.decompress((W/'density-discriminator.json.gz').read_bytes()))
cs,ms,src=D.cases();cases={c['name']:c for c in cs}
rows=[r for r in C['detail'] if r['kind']=='foreground']
# Separate source of hypotheses: operation order and narrowing, never a fitted scalar.
body=inspect.getsource(F.fg.evaluate)
orig='alpha=h(f(f(f(opacity*SEVENTH)*coverage)*acc[3]))'
assert orig in body
variants={
 'original':orig,
 'halfCoverage':orig.replace('*coverage','*h(coverage)'),
 'halfProduct': 'alpha=h(h(f(f(opacity*SEVENTH)*coverage))*acc[3])',
 'reciprocalLast':'alpha=h(f(f(f(opacity*coverage)*acc[3])*SEVENTH))',
 'accFirst':'alpha=h(f(f(f(opacity*SEVENTH)*acc[3])*coverage))',
 'halfReciprocal':'alpha=h(f(f(f(opacity*h(SEVENTH))*coverage)*acc[3]))',
 'halfCoverageAndReciprocal':'alpha=h(f(f(f(opacity*h(SEVENTH))*h(coverage))*acc[3]))',
 'divideLast':'alpha=h(f(f(f(opacity*coverage)*acc[3])/7))',
 'floatWide':'alpha=h(opacity*SEVENTH*coverage*acc[3])',
}
deltas={
 'original':lambda p:p,
 'zero':lambda p:[*p[:4],0,p[5],p[6]],
 'reverseDistanceSign':lambda p:[*p[:4],-p[4],p[5],p[6]],
 'halfDistanceWidth':lambda p:[*p[:4],F.h(p[4]),F.h(p[5]),p[6]]
}
fgCounts=[]
for name,stmt in variants.items():
 g=dict(F.fg.evaluate.__globals__);exec(body.replace(orig,stmt),g);fn=g['evaluate']
 for dn,df in deltas.items():
  res=0;alph=0
  for row in rows:
   c=cases[row['name']];s=c['stages'][row['stage']];n=c['sources'][0];levels=F.predict(ms[n],src[n+'.bin'])
   p=df(row['point']);v=list(map(F.word,fn(s,levels[0],p,sampler=lambda src,uv:F.sample([src],uv,0))))
   res+=sum(a!=b for a,b in zip(v,row['fragment']));alph+=v[3]!=row['fragment'][3]
  fgCounts.append((name,dn,res,alph))
print('foreground candidates',json.dumps(sorted(fgCounts,key=lambda a:a[2])[:20]))
# P3: candidate using the already-observed tone scale (not automatic coefficient recovery).
E=R/'evidence/qualification/native-display-edr-v1'
read=lambda n:[json.loads(l) for l in gzip.decompress((E/(n+'.jsonl.gz')).read_bytes()).splitlines()]
f=lambda w:struct.unpack('<f',struct.pack('<I',w))[0]
h=F.h;ff=F.f
M=[tuple(map(f,m)) for m in [(0x3f528a84,0x3e35d181,0x378db2b2),(0x3d081184,0x3f778017,0xb797943a),(0x3c8bdf25,0x3d94393b,0x3f6919e0)]]
counts=collections.defaultdict(collections.Counter)
def add(n,v,w,seed):counts[n][seed]+=sum(F.word(x)!=y for x,y in zip(v,w))
for seed in (0,1):
 b=read(f'bitmap-{seed}-a');B={(r['space'],r['index'],r['source'],r['actual']):list(map(f,r['words'])) for r in b}
 for tag in (2,4):
  r=next(r for r in read(f'mounted-{seed}-a') if r['dest']==1 and r['tag']==tag and r['tone']==1)
  for j,p in enumerate(r['frames'][1]):
   sr=B[0,j,tag,1];dst=B[1,j,tag,1];src=r['states'][j]['rgba'];converted=r['converted'][j];a=src[3]
   if a==0:ratio=0
   else:ratio=next((x/(y*a) for x,y in zip(sr,src) if y!=0),0)
   add('bitmap',dst,p,seed)
   for cR,c in [('f32',ff),('half',h),('wide',lambda x:x)]:
    for rR,rt in [('f32',ff),('half',h),('wide',lambda x:x)]:
     for pR,pr in [('f32',ff),('half',h),('wide',lambda x:x)]:
      for order in (0,1,2):
       v=[pr(c(x)*rt(ratio))*a if order==0 else pr(c(x*a)*rt(ratio)) if order==1 else pr(c(x)*a)*rt(ratio) for x in converted[:3]]+[a]
       add(f'preP3/{cR}/{rR}/{pR}/{order}',v,p,seed)
   # Independent already-retained coefficients, variation of standard order/precision.
   for cR,c in [('f32',ff),('half',h)]:
    for vR,vr in [('f32',ff),('half',h)]:
     for pR,pr in [('f32',ff),('half',h),('wide',lambda x:x)]:
      for order in itertools.permutations(range(3)):
       for mode in ('fused','separate'):
        rgb=[]
        for m in M:
         q=pr(c(m[order[0]])*vr(sr[order[0]]))
         for k in order[1:]:
          prod=c(m[k])*vr(sr[k]);q=pr(q+prod) if mode=='fused' else pr(q+pr(prod))
         rgb.append(q)
        add(f'postMatrix/{cR}/{vR}/{pR}/{order}/{mode}',rgb+[a],p,seed)
rank=sorted([(n,dict(v),sum(v.values())) for n,v in counts.items()],key=lambda a:a[2])
print('P3 best',json.dumps(rank[:20]))
(W/'candidate-analysis.json').write_text(json.dumps(dict(foreground=fgCounts,p3=rank),separators=(',',':')))
