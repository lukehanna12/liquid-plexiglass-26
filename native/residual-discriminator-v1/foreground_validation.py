import sys
from pathlib import Path
import sys,json,gzip,struct,collections,inspect
W=Path(sys.argv[1]).resolve();R=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(R/'native/spatial-frame-v1'))
import density as D,feedback as F
C=json.loads(gzip.decompress((W/'density-discriminator.json.gz').read_bytes()))
cs,ms,src=D.cases();body=inspect.getsource(F.fg.evaluate)
orig='    alpha=h(f(f(f(opacity*SEVENTH)*coverage)*acc[3]))'
assert orig in body
g=dict(F.fg.evaluate.__globals__)
body=body.replace(orig,'    alpha=h(f(f(f(opacity*SEVENTH)*coverage)*acc[3]))').replace('    return [h(v*h(h(w*h(c[\'edr\']))*a)) for v,w in zip(acc,[.5,.333251953125,.5])]+[a]','    return acc,coverage,opacity,atten')
exec(body,g);fn=g['evaluate']
h,f,word=F.h,F.f,F.word;SEVENTH=F.fg.SEVENTH
counts=collections.defaultdict(collections.Counter);examples={}
def check(c,p,levels,want,group,sampler):
 a=fn(c,levels,p,sampler=sampler)
 if len(a)==4 and not isinstance(a[0],list):return
 acc,cov,op,atten=a
 alphas={
 'original':h(f(f(f(op*SEVENTH)*cov)*acc[3])),
 'halfProduct':h(h(f(f(op*SEVENTH)*cov))*acc[3]),
 'halfReciprocal':h(f(f(f(op*h(SEVENTH))*cov)*acc[3])),
 'halfCoverageAndReciprocal':h(f(f(f(op*h(SEVENTH))*h(cov))*acc[3])),
 'halfReciprocalCoverageProduct':h(h(h(op*h(SEVENTH))*h(cov))*acc[3])
 }
 for n,v in alphas.items():
  a=h(v*atten);q=list(map(word,[h(v*h(h(w*h(c['edr']))*a)) for v,w in zip(acc,[.5,.333251953125,.5])]+[a]))
  bad=sum(x!=y for x,y in zip(q,want));counts[n][group]+=bad;counts[n]['words']+=4
  if bad and n not in examples:examples[n]=dict(group=group,point=p,coverage=cov,acc=acc,got=q,want=want)
for c,rr in zip(cs,C['records'],strict=True):
 assert c['name']==rr['name'];n=c['sources'][0];original=F.predict(ms[n],src[n+'.bin'])
 for s,row in zip(c['stages'],rr['stages'],strict=True):
  if s['kind']!='foreground':continue
  levels=[F.words(bytes.fromhex(C['blobs'][v])) for v in row['capture']] if 'capture' in row else original
  raw=F.words(bytes.fromhex(C['blobs'][row['fragment']]));a,b,w,ht=s['scissor'];W0,H0=c['width'],c['height']
  for y in range(b,b+ht):
   for x in range(a,a+w):
    j=(y*W0+x)*4;d,nx,ny=F.field(s,x,W0);fw=f(abs(F.field(s,x^1,W0)[0]-d));p=[.375+(x+.5)/(4*W0),.4375+(y+.5)/(8*H0),nx,ny,d,fw,1.]
    check(s,p,levels[0],raw[j:j+4],c['name'].split('-')[0]+'-density'+str(W0//64),lambda src,uv:F.sample([src],uv,0))
print(json.dumps(dict(counts=counts,examples=examples),separators=(',',':')))
(W/'foreground-validation.json').write_text(json.dumps(dict(counts=counts,examples=examples),separators=(',',':')))
