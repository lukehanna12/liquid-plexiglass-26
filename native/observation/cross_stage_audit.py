"""Dependency-ordered coverage audit, not a blanket equivalence proof."""
from pathlib import Path
from collections import Counter
import argparse,hashlib,json
R=Path(__file__).resolve().parents[2]
P=R/'evidence/native-cross-stage-audit.json'
def read(p):return json.loads((R/p).read_text())
def sha(p):return hashlib.sha256((R/p).read_bytes()).hexdigest()
def generate():
 m=read('evidence/native-closure-matrix.json')
 rows=[];edges=[];seen={};bound={}
 for o in m['operations']:
  i=o['id'];p=o['prerequisites'];assert all(x in seen for x in p)
  ancestors=set(p)
  for x in p:ancestors.update(seen[x])
  seen[i]=ancestors
  for e in o['evidence']:
   assert (R/e).exists(),e
   if (R/e).is_file() and e not in bound:bound[e]=sha(e)
  rows.append(dict(id=i,status=o['status'],baseline=o['baseline'],ownerPass=o['ownerPass'],prerequisites=p,unclosedAncestors=sorted(x for x in ancestors if next(r for r in rows if r['id']==x)['status']!='native-proof'),evidence=o['evidence'],scopeRef=f"evidence/native-closure-matrix.json#/operations/{len(rows)}"))
  for x in p:
   prev=next(r for r in rows if r['id']==x)
   edges.append(dict(producer=x,consumer=i,producerStatus=prev['status'],consumerStatus=o['status'],sharedEvidence=sorted(set(prev['evidence'])&set(o['evidence'])),scopeRefs=[x,i],unrestrictedCausalJoin="not established by dependency listing; see producer and consumer scope and falsifier"))
 assert len(rows)==153 and len(edges)==355
 return dict(schema=1,target=m['target'],baselineSHA256=m['baselineSHA256'],matrixSHA256=sha('evidence/native-closure-matrix.json'),counts=dict(Counter(r['status'] for r in rows)),operations=rows,edges=edges,evidenceSHA256=bound,oracleObligations=m['oracleObligations'],scope="Dependency-ordered structural evidence and limitation inventory; no independent falsification of every edge claimed. Pass 34 new chain qualifies only the explicitly resolved authored domain. No operation promoted and no unresolved witness waived.")
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--write',action='store_true');a=p.parse_args();d=generate()
 if a.write:P.write_text(json.dumps(d,sort_keys=True,separators=(',',':'))+'\n')
 else:assert json.loads(P.read_text())==d
 print("Cross-stage structural audit:",len(d['operations']),"operations,",len(d['edges']),"edges,",d['counts'])
