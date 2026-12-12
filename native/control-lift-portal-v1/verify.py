#!/usr/bin/env python3
"""Verify the retained owned-window LiftPortal evidence, not native pixel parity."""
import base64, hashlib, json, struct, sys
from pathlib import Path
from collections import Counter
here=Path(__file__).resolve().parent
root=Path(sys.argv[1]).expanduser() if len(sys.argv)>1 else here
local_fixture=here/'bindings.json'
fixture_path=local_fixture if local_fixture.exists() else here.parents[1]/'evidence/qualification/control-lift-portal-v1/bindings.json'
fixture=json.loads(fixture_path.read_text())
def case(name):
    d=next((root/name).rglob('result.json')).parent
    return d, json.loads((d/'result.json').read_text())
def events(name):
    return json.loads(next((root/name).rglob('events.json')).read_text())
def counts(name):
    return Counter(e['fragment'] for e in events(name) if e['event']=='glass-binding')
def pair(name):
    a, b=case(name+'-baseline')[1], case(name+'-trace')[1]
    assert len(a['hashes'])==len(b['hashes'])
    return sum(x==y for x,y in zip(a['hashes'],b['hashes'])),len(a['hashes'])
for c in fixture['cases']:
    raw=(root/c['trace']).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==c['traceSha256']
    original={e['seq']:e for e in json.loads(raw)}
    for b in c['bindings']:
        e=original[b['seq']]
        assert e['event']=='glass-binding' and e['length']==264
        assert e['base64']==b['base64'] and e['edrBase64']==b['edrBase64']
        data=base64.b64decode(b['base64'])
        assert struct.unpack_from('<4e',data,208)==(0,-.25,-.35009765625,-.199951171875)
        assert struct.unpack_from('<4e',data,216)==(-10,0,0,0)
    assert pair(c['case'].removesuffix('-trace'))==(c['pairedFrameMatches'],c['pairedFrames'])
bg='glass_background_sdf_no_bleed_lph'; fg='glass_foreground_sdf_lph'
assert not counts('held-trace') and not counts('noportal-trace')
assert counts('ablation-0')=={fg:3}
assert counts('ablation-2')=={bg:6}
ref=case('effectvalues-trace')[1]['hashes']
assert ref==case('ablation-1')[1]['hashes']
for i in [0,2,3,4]:
    assert all(a!=b for a,b in zip(ref,case(f'ablation-{i}')[1]['hashes']))
# Representative first-frame writer-consumer identities and ordering.
d,_=case('extended-trace')
a={e['seq']:e for e in events('extended-trace')}
tex=lambda i:a[i]['texture']['id']
assert tex(427)==tex(472)==tex(478)
assert tex(435)==tex(438)
assert tex(439)==tex(443)==tex(444)==tex(448)==tex(449)==tex(450)==tex(456)
assert tex(486)==tex(495)
assert tex(522)==tex(528)
assert a[463]['length']==264 and a[463]['fragment']==bg
assert a[537]['event']=='indexed'
assert any(e['event']=='glass-binding' and e['fragment']==fg and e['length']==128 and 528<e['seq']<537 for e in a.values())
for i in [435,448,449,450,472,486,522]:
    e=a[i]; assert (d/e['file']).stat().st_size==e['width']*e['height']*8
# Every retained frame whose full byte stream exists matches its recorded digest.
n=0
for r in root.glob('*/*/result.json'):
    for i,digest in enumerate(json.loads(r.read_text())['hashes']):
        p=r.parent/f'frame-{i}.rgba16f'
        if p.exists():
            assert hashlib.sha256(p.read_bytes()).hexdigest()==digest
            n+=1
print(json.dumps({'backgroundBindings':sum(len(c['bindings']) for c in fixture['cases']),
                  'pairs':{s:pair(s) for s in ['held','reveal','root','extended','slider-dark','slider-small','slider-scale2','toggle-on','toggle-off','segment']},
                  'verifiedFrameByteStreams':n,'fiveAblations':'PASS','wholePortalAblation':'PASS','firstFrameWriterConsumerJoin':'PASS'},indent=2))
