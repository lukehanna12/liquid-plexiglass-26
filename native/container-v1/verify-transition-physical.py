"""Source-bound independent physical transition and regression qualification."""
import hashlib,importlib.util,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
P=ROOT/'evidence/qualification/native-container-transition-strengthening-v1'
spec=importlib.util.spec_from_file_location('prior',ROOT/'native/verify-native-material-vector-v2.py')
prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
receipt=json.loads((P/'receipt.json').read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
def read(name,prefix=''):
    x=receipt['physical'][name];raw=(P/x['path']).read_bytes();assert sha(raw)==x['sha256']
    d=json.loads(raw);assert d['adapter']['vendor']=='apple' and not d['adapter']['isFallbackAdapter']
    for p,h in d.get('sourceSHA256',{}).items():prior.verify_source(prefix+p,h)
    return d
for p,h in receipt['replaySources'].items():assert sha((ROOT/p).read_bytes())==h
assert sha((P/'optical-receipt.json').read_bytes())==receipt['opticalReceiptSHA256']
for name,cases,words,frames,morphs in [('transition',54,55296,4,8),('transfer',20,20480,8,0)]:
    d=read(name);assert d['native'] and d['cases']==cases and d['words']==d['exact']==words and not d['residuals']
    t=d['transfer'];assert t['channels']==2048 and t['branches']==t['nonzero']==t['distinct']==16
    assert t['frames']==t['changed']==frames and t.get('morphFrames',0)==morphs and 0<=t['maxAbsoluteError']<=2e-4
for name,frames in [('baseline',56),('strengthening',73)]:
    d=read(name);assert d['native'] and d['stats']['frames']==frames and d['stats']['words']==frames*4096 and not d['residuals']
d=read('spatial','web/');assert d['native'] and d['frames']==53 and d['words']==334848 and not d['residuals']
d=read('time-scheduling');assert d['native'] and d['rows']==4431 and d['words']==35448 and not d['residuals']
for k,p in [('fixtureSHA256','evidence/qualification/native-time-scheduling-v1/replay.tsv'),('reducerSHA256','web/backdrop-feedback.mjs'),('shaderSHA256','web/native-compositor.wgsl')]:prior.verify_source(p,d[k])
d=read('feedback-reducer');assert d['words']==4096 and not d['residuals']
for name,frames in [('feedback-optics',12),('feedback-backdrop',4)]:
    d=read(name);assert d['frames']==d['changed']==frames and d['channels']==384*frames and 0<=d['maxAbsoluteError']<=2e-4
d=read('container');assert d['count']==1888 and d['phaseChannels']==768 and d['airChannels']==d['tintChannels']==512
assert all(0<=d[k]<=2e-4 for k in ('max','phaseMax','airMax','tintMax'))
print('Physical transition: 55296 exact new native words, 2048 automatic morph/transfer channels; all prior physical container, spatial, temporal, feedback and scheduling regressions verified.')
