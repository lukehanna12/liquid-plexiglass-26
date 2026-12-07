"""Prospective source-to-attachment controls; only original source pixels and
explicit owned vertex/binding operands generate expected output. No native
intermediate readback is used in the prediction."""
import collections,gzip,hashlib,json,random,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];E=ROOT/'evidence/qualification/native-spatial-frame-v1'
sys.path.insert(0,str(ROOT/'native/compositor-lineage-v1'))
from mip_stages import predict
from blend import evaluate as blend
sys.path.insert(0,str(ROOT/'native/background-v1'))
import spatial as bg
sys.modules.pop("cases",None)
sys.path.insert(0,str(ROOT/'native/foreground-v1'))
import edge as fg
from foreground import sample as fg_sample
def words(b):return list(struct.unpack('<'+str(len(b)//2)+'H',b))
def raw(v):return struct.pack('<'+str(len(v))+'H',*v)
def generate():
 cs=[];mips=[];src={}
 for split,seed,num in [('discovery',198763,16),('heldout',651992,12)]:
  rng=random.Random(seed)
  for j in range(num):
   name=f'{split}-{j}'
   def pixels(w,h):
    v=[]
    for y in range(h):
     for x in range(w):
      a=rng.choice([.25,.5,.75,1]);v.extend(bg.word(t) for t in [rng.randrange(1,25)/32*a,rng.randrange(1,25)/32*a,rng.randrange(1,25)/32*a,a])
    return v
   sources=[]
   for i in range(2):
    n=f'{name}-src{i}';b=raw(pixels(32,32));src[n+'.bin']=b;sources.append(n)
    mips.append(dict(name=n,width=32,height=32,mipWidth=16,mipHeight=16,base=[0,0],limits=[0,0,31,31],noBase=False,source=n+'.bin'))
   stages=[]
   for k in range(1 if j%4==0 else 2 if j%4==1 else 3 if j%4==2 else 4):
    typ='foreground' if k%2 else 'background'
    v=(j+k)%4
    if typ=='background':
     c=next(c for c in bg.cases() if c['name']==f'spatial-combined-1-0-{v}')
     u=bytearray.fromhex(c['uniform']);struct.pack_into('<e',u,48+206,j%2);c['uniform']=u.hex()
    else:c=next(c for c in fg.cases() if c['name']==f'edge{[0,1,2,4][v]}-2')
    # Keep known dyadic straight-field vertices; change x edge location,
    # reflected normal, material, source identity and clip/order independently.
    sc=[[0,0,64,4],[8,0,48,4],[0,1,56,3],[16,0,48,3]][(j+k)%4]
    stages.append(dict(kind=typ,uniform=c['uniform'],vertices=c['vertices'],prefix=c['prefix'],edr=c['edr'],bleed=c.get('bleed',False),scissor=sc,source=(j+k)%2))
   if j%3==2:stages.reverse()
   cs.append(dict(name=name,initial=pixels(64,4),stages=stages,sources=sources))
 return cs,mips,src
def expected(c,mips,src):
 ls=[predict(mips[n],src[mips[n]['source']]) for n in c['sources']]
 dst=c['initial'][:];results=[]
 for s in c['stages']:
  l=ls[s['source']];a,b,w,h=s['scissor']
  for y in range(b,b+h):
   for x in range(a,a+w):
    if s['kind']=='background':
     p=bg.point(s,x,y);color=bg.evaluate(s,l,p,'float','fused','fused','alpha-first')
    else:
     p=fg.point(s,x,y);color=fg.evaluate(s,l[0],p)
    i=(y*64+x)*4
    dst[i:i+4]=blend(list(map(bg.word,color)),dst[i:i+4],'over','resolved')
  results.append(dst[:])
 return results
def run():
 cs,ms,src=generate();mips={c['name']:c for c in ms}
 if '--build' in sys.argv:
  for k,b in src.items():(Path(sys.argv[-1])/k).write_bytes(b)
  (E/'cases.json').write_text(json.dumps(cs,separators=(',',':'))+'\n')
  (E/'mip-cases.json').write_text(json.dumps(ms,separators=(',',':'))+'\n')
  return
 assert cs==json.loads((E/'cases.json').read_text());assert ms==json.loads((E/'mip-cases.json').read_text())
 if '--capture' in sys.argv:
  roots=list(map(Path,sys.argv[-4:]));rows=[]
  for m in ms:
   for i,v in enumerate(predict(m,src[m['source']])):
    a,b=[(p/m['name']/f'level-{i}.bin').read_bytes() for p in roots[:2]]
    assert a==b==raw(v),(m['name'],i)
  for c in cs:
   stages=[]
   for i in range(len(c['stages'])):
    a,b=[(p/c['name']/f'stage-{i}.bin').read_bytes() for p in roots[2:]]
    assert a==b and len(a)==2048;stages.append(a.hex())
   rows.append([c['name'],stages])
  (E/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
 data=json.loads(gzip.decompress((E/'readbacks.json.gz').read_bytes()));stats=collections.Counter();res=[];final=0
 for c,(n,stages) in zip(cs,data,strict=True):
  assert c['name']==n;exp=expected(c,mips,src)
  for i,(g,b) in enumerate(zip(exp,stages,strict=True)):
   w=words(bytes.fromhex(b));bad=[(j,a,b) for j,(a,b) in enumerate(zip(g,w)) if a!=b]
   stats['words']+=len(g);stats['exact']+=len(g)-len(bad)
   stats[c['stages'][i]['kind']+'-words']+=len(g);stats[c['stages'][i]['kind']+'-exact']+=len(g)-len(bad)
   if bad:res.append([n,i,bad])
   if i==len(stages)-1:final+=not bad
 r=dict(cases=len(cs),nativeDraws=2*sum(len(c['stages']) for c in cs),sourceMipWords=sum(sum(len(v) for v in predict(m,src[m['source']])) for m in ms),stats=dict(stats),exactFinalFrames=final,residuals=res,scope='Owned native straight SDF draw, explicit raw uniform and source layout, native generated mip source and hardware blend; source-to-frame replay from original pixels. Not mounted automatic renderer.')
 p=E/'receipt.json'
 if '--capture' in sys.argv:p.write_text(json.dumps(r,separators=(',',':'))+'\n')
 else:assert json.loads(p.read_text())==r
 print({k:v for k,v in r.items() if k!='residuals'});print('residuals',[(a,b,len(c),c[:3]) for a,b,c in res[:10]])
if __name__=='__main__':run()
