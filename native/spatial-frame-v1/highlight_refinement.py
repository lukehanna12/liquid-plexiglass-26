"""Resolve the directional half-dot association without fitting coefficients.
Retained candidate comparisons and new independent prospective controls."""
import collections,gzip,hashlib,inspect,json,math,random,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];E=ROOT/'evidence/qualification/native-spatial-highlight-v1'
sys.path.insert(0,str(ROOT/'native/appearance-finite-v1'))
from replay import rows,highlight,field,dec,enc,h,f,SENT
from replay import __dict__ as ns
from qualify import quad_constant,query
from cases import words
def cases():
 out=[]
 for split,seed,count in [('discovery',519274,48),('heldout',791349,48)]:
  rng=random.Random(seed)
  for i in range(count):
   width=[.25,.75,1.5,3,6][i%5];u=[0]*128
   kd=[rng.randrange(-16,17)/16 for _ in range(2)];fd=[rng.randrange(-16,17)/16 for _ in range(2)]
   if kd==[0,0]:kd=[1,0]
   if fd==[0,0]:fd=[0,1]
   mode=i%3
   cols=([1]*4+[0]*4) if mode==0 else ([0]*4+[1]*4) if mode==1 else [.125,.25,.375,.5,.375,.125,.25,.5]
   u[104:124]=words([width,[-.5,0,.25,.5][i%4],0 if mode<2 else .5,kd[0],kd[1],width*1.5,[-.25,0,.25,.5][(i+1)%4],0 if mode<2 else .75,*fd,[0,.25,.75,1][i%4],[-.25,0,.125][i%3],*cols])
   tex=[]
   nx0=rng.randrange(-20,21)/16;ny0=rng.randrange(-20,21)/16
   for y in range(8):
    for x in range(16):
     d=((x-7)**2+(y-3)**2)/32-1.5 if i%2 else (x-7)/4+(y-3)**2/32
     nx=nx0+(y-3)/16;ny=ny0+(x-7)/16
     if nx==ny==0:nx=1/16
     tex+=words([d,nx,ny,rng.randrange(0,9)/8])
   out.append(dict(name=f'{split}-varying-{i}',kind='highlight',uniform=u,color=words([0,0,0,1]),sampled=tex,destination=[0]*512))
 return out
def candidate(c,i):
 # Independently enumerate associations from retained AIR half-dot operands.
 # Do not change the original immutable replay or its residual receipt.
 return selected(c,i)
code=inspect.getsource(highlight).replace('def highlight(','def selected(').replace('h(vx*nx+vy*ny) if mode==0 else h(h(vx*nx)+h(vy*ny))','h(h(vx*nx)+vy*ny)')
namespace=dict(ns);exec(code,namespace);selected=namespace['selected']
def run():
 cs=cases()
 if '--build' in sys.argv:
  (E/'cases.json').write_text(json.dumps(cs,separators=(',',':'))+'\n');return
 assert cs==json.loads((E/'cases.json').read_text())
 if '--capture' in sys.argv:
  a,b=map(Path,sys.argv[-2:]);out=[]
  for c in cs:
   x,y=[(r/(c['name']+'.bin')).read_bytes() for r in (a,b)]
   assert x==y and len(x)==1024;out.append([c['name'],list(struct.unpack('<512H',x))])
  (E/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(out,separators=(',',':')).encode(),mtime=0))
 new=json.loads(gzip.decompress((E/'readbacks.json.gz').read_bytes()))
 argv=sys.argv[:];sys.argv=[sys.argv[0]]
 try:retained=[(c,o) for c,o in rows() if c['kind']=='highlight']
 finally:sys.argv=argv
 groups={'retained':retained,'new':[(c,o) for c,(n,o) in zip(cs,new,strict=True) if c['name']==n]}
 assert len(groups['new'])==len(cs)
 counts={};res=[];fixture=[]
 for group,data in groups.items():
  for c,o in data:
   k=group+'/'+('constant' if quad_constant(c) else 'varying')+'/'+c['name'].split('-')[0]
   s=counts.setdefault(k,dict(cases=0,words=0,oldResidual=0,newResidual=0));s['cases']+=1
   for i in range(0,512,4):
    w=tuple(o[i:i+4]);old=highlight(c,i);g=candidate(c,i)
    s['words']+=4;s['oldResidual']+=sum(a!=b for a,b in zip(old,w));s['newResidual']+=sum(a!=b for a,b in zip(g,w))
    if g!=w:res.append([c['name'],i//4,list(g),list(w)])
    # Prior quad-constant controls are already in the original fixture.
    if not quad_constant(c):
     discard=w==SENT;fixture.append([c['name'],i//4,*query(c,i),int(discard),*([0]*4 if discard else w)])
 text=''.join('\t'.join(map(str,r))+'\n' for r in fixture).encode()
 receipt=dict(target='25F80 / Apple M2 / G14G',candidate='h(h(vx*nx)+vy*ny)',stats=counts,newDraws=len(cs)*2,residuals=res,fixtureSHA256=hashlib.sha256(text).hexdigest(),scope='Direct native fixed-fragment varying normal and independent fine-quad derivative controls. No original field texture producer or universal G14G proof.')
 if '--capture' in sys.argv:
  (E/'receipt.json').write_text(json.dumps(receipt,separators=(',',':'))+'\n')
  if not res:(E/'runtime.tsv').write_bytes(text)
 else:
  assert json.loads((E/'receipt.json').read_text())==receipt
  if not res:assert (E/'runtime.tsv').read_bytes()==text
 print(counts,'residuals',len(res),res[:5])
if __name__=='__main__':run()
