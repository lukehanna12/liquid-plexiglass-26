"""Same logical geometry, independent final pixel density. Original source
generation and explicit binding retained; native and prediction recapture
their own prior attachment. No resized optical result."""
import collections,gzip,hashlib,json,sys
from pathlib import Path
import feedback as F
E=F.ROOT/'evidence/qualification/native-spatial-density-v1'
def cases():
 cs,ms,src=F.generate();out=[]
 for k in [0,1,2,3,12,13,14,15]:
  c=cs[k];factor=2 if k%2==0 else 4
  a=c['initial'];c['initial']=[v for y in range(4*factor) for x in range(64*factor) for v in a[(y//factor*64+x//factor)*4:(y//factor*64+x//factor)*4+4]]
  c['width']=64*factor;c['height']=4*factor;c['name']+='-density'+str(factor)
  for s in c['stages']:s['scissor']=[v*factor for v in s['scissor']]
  out.append(c)
 return out,{m['name']:m for m in ms},src
def run():
 cs,ms,src=cases()
 if '--build' in sys.argv:
  (E/'cases.json').write_text(json.dumps(cs,separators=(',',':'))+'\n');return
 assert cs==json.loads((E/'cases.json').read_text())
 if '--capture' in sys.argv:
  roots=list(map(Path,sys.argv[-2:]));rows=[]
  for c in cs:
   stages=[];captures={}
   for i,s in enumerate(c['stages']):
    a,b=[(p/c['name']/f'stage-{i}.bin').read_bytes() for p in roots]
    assert a==b and len(a)==c['width']*c['height']*8;stages.append(a.hex())
    if 'captureBase' in s:
     ls=[]
     for level in range(3):
      a,b=[(p/c['name']/f'capture-{i}-{level}.bin').read_bytes() for p in roots];assert a==b;ls.append(a.hex())
     captures[str(i)]=ls
   rows.append([c['name'],stages,captures])
  (E/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
 rows=json.loads(gzip.decompress((E/'readbacks.json.gz').read_bytes()));stats=collections.Counter();res=[];fixture=[];exact=0
 for c,(n,stages,captures) in zip(cs,rows,strict=True):
  assert n==c['name'];exp,cap=F.expected(c,ms,src);casebad=False;lines=[]
  lines.append(['C',n,F.raw(c['initial']).hex(),src[c['sources'][0]+'.bin'].hex(),c['width'],c['height']])
  for i,(g,b,s) in enumerate(zip(exp,stages,c['stages'],strict=True)):
   want=F.words(bytes.fromhex(b));bad=[(j,a,b) for j,(a,b) in enumerate(zip(g,want,strict=True)) if a!=b];stats['words']+=len(g);stats['exact']+=len(g)-len(bad)
   if bad:res.append([n,i,bad]);casebad=True
   v=s['vertices'];lines.append(['S',s['kind'],s['uniform'],s['edr'],int(s['bleed']),v[4],v[5],v[12],v[21],*s['scissor'],s.get('coverage',1),s['prefix'][4],s['prefix'][6],*(s.get('captureBase',['-','-'])),b])
  for i,ls in cap.items():
   for j,(g,b) in enumerate(zip(ls,captures[str(i)],strict=True)):
    want=F.words(bytes.fromhex(b));bad=[(k,a,b) for k,(a,b) in enumerate(zip(g,want,strict=True)) if a!=b];stats['capture-words']+=len(g);stats['capture-exact']+=len(g)-len(bad)
    if bad:res.append([n,i,j,bad]);casebad=True
  if not casebad:exact+=1;fixture+=lines;stats['qualified-words']+=sum(len(F.words(bytes.fromhex(b))) for b in stages)
 text=''.join('\t'.join(map(str,r))+'\n' for r in fixture).encode()
 r=dict(cases=len(cs),nativeDraws=2*sum(len(c['stages']) for c in cs),stats=dict(stats),qualifiedCases=exact,residuals=res,fixtureSHA256=hashlib.sha256(text).hexdigest(),scope='Same logical rect at density 2 and 4; exact per-density frame compared to native, not equality of different sample grids.')
 if '--capture' in sys.argv:
  (E/'receipt.json').write_text(json.dumps(r,separators=(',',':'))+'\n');(E/'runtime.tsv').write_bytes(text)
 else:
  assert json.loads(json.dumps(r))==json.loads((E/'receipt.json').read_text());assert text==(E/'runtime.tsv').read_bytes()
 print({k:v for k,v in r.items() if k!='residuals'});print('residuals',[(a,b,len(z[-1])) for a,b,*z in res[:12]])
if __name__=='__main__':run()
