"""Prospectively seeded blend controls, distinct from the mounted trace."""
import json,random,struct,sys,gzip,hashlib,collections
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-compositor-lineage-v1'
def h(x):return struct.unpack('<H',struct.pack('<e',x))[0]
def v(x):return struct.unpack('<e',struct.pack('<H',x))[0]
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def generate():
 rows=[]
 for split,seed,count in [('discovery',209781,32),('heldout',812301,24)]:
  rng=random.Random(seed)
  for i in range(count):
   w,ht=(16,8) if i%2 else (12,10)
   def pixels():
    a=[]
    for j in range(w*ht):
     alpha=rng.choice([0,1/4096,.125,.375,.625,.875,1,rng.randrange(1,1024)/1024])
     # signed/HDR RGB, finite premultiplied range; independent secondary
     a.extend(map(h,[rng.randrange(-512,2049)/1024*alpha for k in range(3)]+[alpha]))
    return a
   stages=[]
   for j in range(4):
    sc=[[0,0,w,ht],[2,1,w-3,ht-2],[0,2,w-2,ht-2],[w//2,0,w-w//2,ht-1]][j]
    stages.append(dict(mode='in' if (i+j)%3==1 else 'over',scissor=sc,source=pixels()))
   rows.append(dict(name=f'{split}-{i}',width=w,height=ht,initial=pixels(),secondary=pixels(),stages=stages))
 return rows
def evaluate(s,d,mode,arithmetic):
 a=v(s[3]);factor=a if mode=='in' else 1-a
 if arithmetic in ('half-factor','half-fma','half-separate','resolved'):factor=v(h(factor))
 result=[]
 for x,y in zip(s,d):
  p=v(y)*factor;src=0 if mode=='in' else v(x)
  if mode=='in' and arithmetic=='resolved':z=p
  elif arithmetic=='half-separate':z=v(h(p))+src
  elif arithmetic in ('float','half-factor','resolved'):z=f(f(p)+src)
  else:z=p+src
  result.append(h(z))
 return result
def capture(a,b):
 rows=[]
 for c in generate():
  stages=[]
  for i in range(len(c['stages'])):
   x,y=[(Path(p)/c['name']/f'stage-{i}.bin').read_bytes() for p in (a,b)]
   assert x==y and len(x)==c['width']*c['height']*16
   stages.append(x.hex())
  rows.append([c['name'],stages])
 (E/'blend-readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
def analyze():
 cs=generate();assert cs==json.loads((E/'blend-cases.json').read_text())
 raw=json.loads(gzip.decompress((E/'blend-readbacks.json.gz').read_bytes()))
 stats=collections.Counter();res=[];fixture=[]
 for c,(name,stages) in zip(cs,raw,strict=True):
  assert name==c['name'];n=c['width']*c['height']*4;dest=c['initial'][:]
  for i,(st,blob) in enumerate(zip(c['stages'],stages,strict=True)):
   out=list(struct.unpack('<'+str(n*2)+'H',bytes.fromhex(blob)))
   assert out[n:]==c['secondary']
   x0,y0,w,h0=st['scissor']
   for p in range(n//4):
    x,y=p%c['width'],p//c['width'];covered=x0<=x<x0+w and y0<=y<y0+h0
    s=st['source'][p*4:p*4+4];d=dest[p*4:p*4+4];want=out[p*4:p*4+4]
    for m in ('float','full-fma','half-factor','half-fma','half-separate','resolved'):
     got=evaluate(s,d,st['mode'],m) if covered else d
     stats[c['name'].split('-')[0],st['mode'],m]+=sum(a==b for a,b in zip(got,want))
    stats[c['name'].split('-')[0],st['mode'],'words']+=4
    assert (evaluate(s,d,st['mode'],'resolved') if covered else d)==want,(name,i,p)
    stats['secondary']+=4
    if covered:stats['covered']+=4
    else:assert want==d;stats['clipped']+=4
    fixture.append([name,i,p,st['mode'],int(covered),*s,*d,*c['secondary'][p*4:p*4+4],*want])
   dest=out[:n]
 print(*stats.items(),sep='\n')
 return stats,fixture
if __name__=='__main__':
 if '--build' in sys.argv:(E/'blend-cases.json').write_text(json.dumps(generate(),separators=(',',':'))+'\n')
 elif '--capture' in sys.argv:capture(*sys.argv[-2:])
 else:
  stats,fixture=analyze()
  data=''.join('\t'.join(map(str,r))+'\n' for r in fixture).encode()
  receipt=dict(cases=len(generate()),draws=2*sum(len(c['stages']) for c in generate()),primaryWords=stats['secondary'],secondaryWords=stats['secondary'],coveredWords=stats['covered'],clippedWords=stats['clipped'],priorDestinationInSignedZeroResiduals=sum(stats[(p,'in','words')]-stats[(p,'in','half-factor')] for p in ('discovery','heldout')),fixtureSHA256=hashlib.sha256(data).hexdigest(),scope='Owned Metal blend descriptor isolation; actual RGBA16Float render attachment, explicit per-pixel half source, scissor, sequential readbacks. Not recovered automatic optical inputs.')
  if '--write' in sys.argv:
   (E/'blend-runtime.tsv').write_bytes(data)
   (E/'blend-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
  else:
   assert (E/'blend-runtime.tsv').read_bytes()==data
   assert json.loads((E/'blend-receipt.json').read_text())==receipt
  print(receipt)
