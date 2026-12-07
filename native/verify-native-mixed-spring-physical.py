"""Requalify independent physical attachment and feedback routes."""
import hashlib,importlib.util,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];P=ROOT/'evidence/qualification/native-mixed-spring-v1'
s=importlib.util.spec_from_file_location('prior',ROOT/'native/verify-native-material-vector-v2.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
r=json.loads((P/'receipt.json').read_text())
def read(n):
    o=r['physical'][n];raw=(P/o['path']).read_bytes();assert hashlib.sha256(raw).hexdigest()==o['sha256']
    d=json.loads(raw);assert d['adapter']['vendor']=='apple' and not d['adapter']['isFallbackAdapter']
    for p,h in d.get('sourceSHA256',{}).items():m.verify_source(p,h)
    return d
for n,f in [('physical-baseline',56),('physical-strengthening',73)]:
    d=read(n);assert d['native'] and d['stats']['frames']==f and d['stats']['words']==4096*f and not d['residuals']
d=read('physical-time-scheduling');assert d['native'] and d['rows']==4431 and d['words']==35448 and not d['residuals']
assert d['counts']=={'N':448,'S':12762,'R':384,'A':8123,'T':171,'V':2161,'Q':148,'W':1404,'D':680}
for k,p in [('fixtureSHA256','evidence/qualification/native-time-scheduling-v1/replay.tsv'),('reducerSHA256','web/backdrop-feedback.mjs'),('shaderSHA256','web/native-compositor.wgsl')]:m.verify_source(p,d[k])
d=read('physical-feedback-reducer');assert d['words']==4096 and not d['residuals']
for n,f in [('optics',12),('backdrop',4)]:
    d=read('physical-feedback-'+n);assert d['frames']==d['changed']==f and d['channels']==384*f and 0<=d['maxAbsoluteError']<=2e-4
print('Physical: 129 temporal frames / 528384 attachment words, 35448 time-scheduling words, 4096 feedback reduction words, 6144 feedback optical channels')
