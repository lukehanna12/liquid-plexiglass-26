"""Verify the owned native replay and captured inputs; no portable pixel fit."""
import pathlib,hashlib,json,base64,sys
root=pathlib.Path(sys.argv[1])
d=root/'fused-highlight'
e=pathlib.Path(__file__).resolve().parents[2]/'evidence/qualification/control-lift-portal-v3'
r=json.loads((e/'receipt.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for name,h in r['artifacts'].items():assert sha(d/name)==h,name
a=root/'toolbar-after-keyfill/frame-0.rgba16f'
assert a.read_bytes()==(d/'analytic-fused-1.bin').read_bytes()
assert sha(a)==r['nativeReplaySHA256']==r['captureSHA256']
ev=json.loads((a.parent/'events.json').read_text())
for n,g in enumerate(x for x in ev if x['event']=='highlight-gate'):
 q=next(x for x in reversed(ev[:g['seq']]) if x['event']=='geometry-binding')
 b=q['ranges']['bounded-shared-ranges']
 for k in ['vertex/1','vertex/2','vertex/3','fragment/1','indices']:
  v=q['ranges'].get(k) or b[k];raw=base64.b64decode(v['base64'])
  if k=='vertex/1':raw=b''.join(raw[i:i+40] for i in range(0,48*q['vertexCount'],48))
  if k=='vertex/3':raw=base64.b64decode(b[k]['base64'])[:32]
  assert raw==(d/f'draw{n}-{k.replace("/","-")}.bin').read_bytes(),k
print('Native replay and source records verified:',r['nativeWords'],'words')
