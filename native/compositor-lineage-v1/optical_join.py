"""Cross-pass numeric join: independently qualified Pass 19 words as resolved
fragment inputs to isolated Metal blend. Not automatic mounted draw replay."""
import json,random,struct,gzip,sys,hashlib
from pathlib import Path
from blend import E,ROOT,evaluate,v
def readopt(f):
 cases={};name=None
 for line in (ROOT/f).read_text().splitlines():
  r=line.split('\t')
  if r[0]=='C':name=r[1];cases[name]=[]
  else:cases[name].append(list(map(int,r[-4:])))
 return {n:p for n,p in cases.items() if len(p)>=128 and any(0<v(x[3])<1 for x in p) and all(0<=v(x[3])<=1 for x in p)}
def readapp(f):
 cases={}
 for line in (ROOT/f).read_text().splitlines():
  r=line.split('\t')
  cases.setdefault(r[0],[]).append(list(map(int,r[-4:])))
 return {n:p for n,p in cases.items() if len(p)==128 and n.startswith('heldout') and all(0<=v(x[3])<=1 for x in p) and any(0<v(x[3])<1 for x in p)}
FILES=['evidence/qualification/native-optical-bgra-v1/background/runtime.tsv','evidence/qualification/native-optical-bgra-v1/foreground/runtime.tsv','evidence/qualification/native-appearance-finite-v1/runtime.tsv']
def cases():
 tables=[readopt(FILES[0]),readopt(FILES[1]),readapp(FILES[2])]
 rng=random.Random(901338);rows=[];joins=[]
 def get(k):
  t=tables[k];n=rng.choice(sorted(t));p=t[n];start=rng.randrange(len(p)-127)
  return [x for c in p[start:start+128] for x in c],dict(file=FILES[k],case=n,start=start,count=128)
 for i in range(16):
  d,dr=get(0);secondary,sr=get(0);stages=[];j=[]
  for k in ([0,1,2,1] if i%2 else [1,2,0,1]):
   src,r=get(k);mode='in' if len(j)==1 else 'over'
   stages.append(dict(mode=mode,scissor=[[0,0,16,8],[1,1,13,6],[3,0,13,7],[0,2,12,6]][len(j)],source=src));j.append(r)
  rows.append(dict(name=f'optical-{i}',width=16,height=8,initial=d,secondary=secondary,stages=stages));joins.append(dict(name=f'optical-{i}',initial=dr,secondary=sr,stages=j))
 return rows,joins
def run():
 rows,joins=cases();assert len(rows)==16
 if '--build' in sys.argv:
  (E/'optical-cases.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')
  (E/'optical-joins.json').write_text(json.dumps(joins,indent=2)+'\n')
  return
 assert rows==json.loads((E/'optical-cases.json').read_text())
 assert joins==json.loads((E/'optical-joins.json').read_text())
 if '--capture' in sys.argv:
  roots=list(map(Path,sys.argv[-2:]));data=[]
  for c in rows:
   a=[]
   for i in range(4):
    x,y=[(p/c['name']/f'stage-{i}.bin').read_bytes() for p in roots]
    assert x==y and len(x)==2048;a.append(x.hex())
   data.append([c['name'],a])
  (E/'optical-readbacks.json.gz').write_bytes(gzip.compress(json.dumps(data,separators=(',',':')).encode(),mtime=0))
 raw=json.loads(gzip.decompress((E/'optical-readbacks.json.gz').read_bytes()))
 lines=[]
 for c,(name,stages) in zip(rows,raw,strict=True):
  assert c['name']==name;d=c['initial'][:]
  for i,(s,blob) in enumerate(zip(c['stages'],stages,strict=True)):
   out=list(struct.unpack('<1024H',bytes.fromhex(blob)));assert out[512:]==c['secondary']
   a,b,w,h=s['scissor']
   for p in range(128):
    covered=a<=p%16<a+w and b<=p//16<b+h
    src=s['source'][4*p:4*p+4];dst=d[4*p:4*p+4];other=c['secondary'][4*p:4*p+4];want=out[4*p:4*p+4]
    got=evaluate(src,dst,s['mode'],'resolved') if covered else dst
    assert got==want,(name,i,p,got,want)
    lines.append([name,i,p,s['mode'],int(covered),*src,*dst,*other,*want])
   d=out[:512]
 data=''.join('\t'.join(map(str,r))+'\n' for r in lines).encode()
 receipt=dict(cases=16,draws=128,words=len(lines)*8,fixtureSHA256=hashlib.sha256(data).hexdigest(),sourceSHA256={f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in FILES},scope='Explicit cross-pass sampled optical words and isolated hardware blend, not automatic mounted layer lineage.')
 if '--capture' in sys.argv:
  (E/'optical-runtime.tsv').write_bytes(data);(E/'optical-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
 else:
  assert (E/'optical-runtime.tsv').read_bytes()==data and json.loads((E/'optical-receipt.json').read_text())==receipt
 print(receipt)
if __name__=='__main__':run()
