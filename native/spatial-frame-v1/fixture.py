"""Assemble original-source runtime fixtures from independent native readbacks."""
import gzip,hashlib,json,sys
from spatial_replay import E,generate,raw,words,predict
from pathlib import Path
def run():
 cs,ms,src=generate()
 native=json.loads(gzip.decompress((E/'readbacks.json.gz').read_bytes()))
 p=E/'mip-readbacks.json.gz'
 if '--capture' in sys.argv:
  roots=list(map(Path,sys.argv[-2:]));a=[]
  for c in ms:
   l=[]
   for i,g in enumerate(predict(c,src[c['source']])):
    x,y=[(r/c['name']/f'level-{i}.bin').read_bytes() for r in roots]
    assert x==y==raw(g);l.append(x.hex())
   a.append([c['name'],l])
  p.write_bytes(gzip.compress(json.dumps(a,separators=(',',':')).encode(),mtime=0))
 a=json.loads(gzip.decompress(p.read_bytes()))
 for c,(n,l) in zip(ms,a,strict=True):
  assert n==c['name'] and l==[raw(v).hex() for v in predict(c,src[c['source']])]
 rows=[]
 for c,(n,stages) in zip(cs,native,strict=True):
  assert c['name']==n
  rows.append(['C',n,raw(c['initial']).hex(),*[src[k+'.bin'].hex() for k in c['sources']]])
  for s,b in zip(c['stages'],stages,strict=True):
   v=s['vertices'];rows.append(['S',s['source'],s['kind'],s['uniform'],s['edr'],int(s['bleed']),v[4],v[5],v[12],v[21],*s['scissor'],b])
 t=''.join('\t'.join(map(str,r))+'\n' for r in rows).encode()
 receipt=dict(cases=len(cs),fixtureSHA256=hashlib.sha256(t).hexdigest(),mipArchiveSHA256=hashlib.sha256(p.read_bytes()).hexdigest(),sourceBytes=sum(map(len,src.values())),scope='Original inputs and independently repeated native mip/output readbacks; no output used as input to a later stage prediction.')
 if '--capture' in sys.argv:
  (E/'runtime.tsv').write_bytes(t);(E/'fixture-receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
 else:assert (E/'runtime.tsv').read_bytes()==t and json.loads((E/'fixture-receipt.json').read_text())==receipt
 print(receipt)
if __name__=='__main__':run()
