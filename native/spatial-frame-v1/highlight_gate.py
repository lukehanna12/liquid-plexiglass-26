"""Independent f32 reciprocal-FMA gate candidate and prospective holdout.
Retain the prior four-word discrepancy and all alternatives."""
import collections,gzip,hashlib,inspect,json,random,struct,sys
from pathlib import Path
import highlight_refinement as prior
from replay import rows,highlight,field,dec,enc,h,f,SENT
from replay import __dict__ as ns
from qualify import quad_constant,query
E=prior.ROOT/'evidence/qualification/native-spatial-highlight-gate-v1'
def cases():
 # Independent prospective seeds, not fitted to the old output. A wider
 # distance/normal set distinguishes reciprocal, division and gate order.
 code=inspect.getsource(prior.cases).replace("def cases():","def controls():").replace("('discovery',519274,48),('heldout',791349,48)","('gateA',1593721,48),('gateB',910773,48)")
 q=dict(prior.__dict__);exec(code,q)
 return q['controls']()
def isolate():
 c=prior.cases()[47];a=[]
 from cases import words
 for mode in range(8):
  u=c['uniform'][:]
  if mode in (0,1,2,3):u[116:124]=words([1]*4+[0]*4 if mode%2==0 else [0]*4+[1]*4)
  if mode<2 or mode==4:u[106]=u[111]=0
  if mode==5:u[106]=0
  if mode==6:u[111]=0
  a.append(dict(c,name=f'isolate-{mode}',uniform=u))
 return a
def make(lo,hi):
 code=prior.code.replace('f(f(d/fw)+.5)',lo).replace('f(f(f(width-d)/fw)+.5)',hi)
 q=dict(ns);exec(code,q);return q['selected']
CANDS={
 'separate':make('f(f(d/fw)+.5)','f(f(f(width-d)/fw)+.5)'),
 'reciprocal-fma':make('f(d*f(1/fw)+.5)','f(f(width-d)*f(1/fw)+.5)'),
 'reciprocal-low':make('f(d*f(1/fw)+.5)','f(f(f(width-d)/fw)+.5)'),
 'wide-division':make('f(d/fw+.5)','f(f(width-d)/fw+.5)'),
}
def run():
 cs=cases()
 if '--build' in sys.argv:
  (E/'cases.json').write_text(json.dumps(cs,separators=(',',':'))+'\n');(E/'isolate-cases.json').write_text(json.dumps(isolate(),separators=(',',':'))+'\n');return
 assert cs==json.loads((E/'cases.json').read_text());assert isolate()==json.loads((E/'isolate-cases.json').read_text())
 if '--capture' in sys.argv:
  roots=list(map(Path,sys.argv[-4:]))
  for name,cs1,a,b in [('readbacks',cs,*roots[:2]),('isolate-readbacks',isolate(),*roots[2:])]:
   out=[]
   for c in cs1:
    x,y=[(p/(c['name']+'.bin')).read_bytes() for p in (a,b)];assert x==y and len(x)==1024;out.append([c['name'],list(struct.unpack('<512H',x))])
   (E/(name+'.json.gz')).write_bytes(gzip.compress(json.dumps(out,separators=(',',':')).encode(),mtime=0))
 def load(cs,file):
  out=json.loads(gzip.decompress(file.read_bytes()));assert len(out)==len(cs)
  return [(c,o) for c,(n,o) in zip(cs,out,strict=True) if c['name']==n]
 argv=sys.argv[:];sys.argv=[sys.argv[0]]
 try:old=[(c,o) for c,o in rows() if c['kind']=='highlight']
 finally:sys.argv=argv
 data=[('retained',old),('first-prospective',load(prior.cases(),prior.E/'readbacks.json.gz')),('isolated',load(isolate(),E/'isolate-readbacks.json.gz')),('new-holdout',load(cs,E/'readbacks.json.gz'))]
 counts={};res={k:[] for k in CANDS};fixture=[]
 for group,rs in data:
  for c,o in rs:
   for i in range(0,512,4):
    w=tuple(o[i:i+4]);k=group+'/'+c['name'].split('-')[0];s=counts.setdefault(k,dict(words=0,**{k:0 for k in CANDS}));s['words']+=4
    for name,fn in CANDS.items():
     g=fn(c,i);s[name]+=sum(x!=y for x,y in zip(g,w))
     if g!=w:res[name].append([group,c['name'],i//4,list(g),list(w)])
    if not quad_constant(c):
     discard=w==SENT;fixture.append([group+'/'+c['name'],i//4,*query(c,i),int(discard),*([0]*4 if discard else w)])
 text=''.join('\t'.join(map(str,r))+'\n' for r in fixture).encode()
 receipt=dict(cases=len(cs),isolateCases=len(isolate()),nativeDraws=2*(len(cs)+len(isolate())),stats=counts,residuals=res,fixtureSHA256=hashlib.sha256(text).hexdigest(),scope='Actual fixed-fragment varying-normal controls; f32 reciprocal plus fused low ramp candidate vs wide and separate alternatives. Explicit resolved derivative, not automatic field producer.')
 if '--capture' in sys.argv:
  (E/'receipt.json').write_text(json.dumps(receipt,separators=(',',':'))+'\n')
  if not res['reciprocal-fma']:(E/'runtime.tsv').write_bytes(text)
 else:
  assert json.loads((E/'receipt.json').read_text())==receipt
  if not res['reciprocal-fma']:assert (E/'runtime.tsv').read_bytes()==text
 print(counts,'residuals',{k:sum(sum(x!=y for x,y in zip(r[3],r[4])) for r in v) for k,v in res.items()})
 print({k:v[:2] for k,v in res.items()})
if __name__=='__main__':run()
