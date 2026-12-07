"""Reconcile public callback and renderer observations without equating their clocks."""
import collections,gzip,hashlib,json,math,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]; E=ROOT/'evidence/qualification/native-temporal-frame-v1'
sys.path.insert(0,str(ROOT/'native/spatial-frame-v1'))
from timing import lineages
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def D(s):return struct.unpack('>d',bytes.fromhex(s))[0]
def main():
 record='--record' in sys.argv; modes=['base-a','base-b','trace-a','trace-b']; reports={}; archives={}
 for mode in modes:
  p=E/f'mounted-{mode}.json.gz'
  if record:
   rows=list(map(json.loads,(ROOT.parent/f'mounted-{mode}.jsonl').read_text().splitlines()))
   descriptors={str(i):json.loads((ROOT.parent/f'mounted-{mode}'/f'scene-{i}'/'events.json').read_text()) for i in range(8)} if mode.startswith('trace') else {}
   p.write_bytes(gzip.compress(json.dumps(dict(rows=rows,descriptors=descriptors),separators=(',',':')).encode(),mtime=0))
  data=json.loads(gzip.decompress(p.read_bytes()));archives[mode]=sha(p);rows=data['rows'];ds=data['descriptors'];cnt=collections.Counter(); scenes=[]
  assert [x['seq'] for x in rows]==list(range(len(rows)))
  assert all(D(a['wall'])<=D(b['wall']) for a,b in zip(rows,rows[1:]))
  for i in range(8):
   rs=[x for x in rows if x['scene']==i]; cfg=rs[0];assert cfg['kind']=='configuration' and not cfg['key'] and not cfg['active'] and rs[-1]['kind']=='sceneEnd'
   es={x['event']:x for x in rs if x['kind']=='eventBegin'};assert len(es)==2
   ends={x['event']:x for x in rs if x['kind']=='eventEnd'};assert set(ends)==set(es)
   assert all(es[k]['seq']<ends[k]['seq'] for k in es)
   b=[x for x in rs if x['kind']=='renderBegin'];e=[x for x in rs if x['kind']=='renderEnd']
   assert len(b)==len(e)==7 and [x['frame'] for x in b]==[x['frame'] for x in e]==list(range(7))
   assert all(x['seq']<y['seq'] for x,y in zip(b,e))
   counts,frames=lineages(ds[str(i)]) if ds else ({},{})
   if ds:assert set(frames)==set(map(str,range(7)))
   cnt.update(counts);cnt['frames']+=7;cnt['sentinels']+=sum(x['sentinel'] for x in e)
   for x in rs:
    k=x['kind']
    if k in ('traversal','animate','merge','completion'):
     cnt[k]+=1
     if x['event']:
      assert x['event'] in es and es[x['event']]['seq']<x['seq']
      cnt[k+'Marked']+=1
      if k=='traversal':
       for key in ('payload','source','alpha','x'):assert x[key]==es[x['event']][key]
    if k=='animate':
     t=D(x['t']); assert math.isfinite(t) and t>=0 and D(x['entered'])<=D(x['wall'])
     assert x['logicalOut']==(x['logicalIn'] or t>=.09375)
     assert (x['result'] is None)==(t>.1875)
     if x['scalar'] and x['result'] is not None:
      assert D(x['result'])==D(x['target'])*max(0,min(1,t/.1875))
      cnt['scalarExact']+=1
     cnt['callbacksWithinRender']+=any(a['seq']<x['seq']<z['seq'] for a,z in zip(b,e))
    if k=='merge':cnt['mergeAccepted']+=x['accept']
   for j,(a,z) in enumerate(zip(b,e)):
    assert len(z['sha256'])==64
    if j:
     changed=a['source']!=b[j-1]['source']
     if changed:cnt['sourceChanges']+=1
     same=frames.get(str(j),{}).get('glass-same',0);prior=frames.get(str(j),{}).get('glass-prior',0)
     if ds:
      cnt['sourceChangeSameWrites']+=same if changed else 0
      cnt['unchangedSourceSameWrites']+=same if not changed else 0
      cnt['unchangedSourcePriorWrites']+=prior if not changed else 0
     cnt['sameRequestedDifferentHash']+=a['requested']==b[j-1]['requested'] and z['sha256']!=e[j-1]['sha256'] and not z['sentinel'] and not e[j-1]['sentinel']
   scenes.append(dict(scene=i,style=cfg['style'],mode=cfg['mode'],frameHashes=[x['sha256'] for x in e],source=[x['source'] for x in b],payload=[x['payload'] for x in b],requested=[x['requestedElapsed'] for x in b],lineage=frames))
  reports[mode]=dict(counts=dict(cnt),scenes=scenes)
 a,b=reports['trace-a'],reports['trace-b'];assert [x['lineage'] for x in a['scenes']]==[x['lineage'] for x in b['scenes']]
 totals=collections.Counter()
 for r in reports.values():totals.update(r['counts'])
 out=dict(scope='Owned public transaction, custom-animation child, offscreen renderer and descriptor-only logical texture writer joins; no physical graph clock, native allocation generation or pixel equivalence inferred. Hashes are observations, not predicted outputs.',sourceSHA256=sha(Path(__file__).with_name('Mounted.swift')),priorTimingSHA256=sha(ROOT/'evidence/qualification/native-spatial-timing-v1/receipt.json'),archives=archives,totals=dict(totals),runs=reports)
 p=E/'mounted-receipt.json'
 if record:p.write_text(json.dumps(out,indent=2)+'\n')
 else:assert json.loads(p.read_text())==out
 print(dict(totals))
if __name__=='__main__':main()
