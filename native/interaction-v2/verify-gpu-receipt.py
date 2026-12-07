"""Validate retained physical projected-frame receipt and reviewed source bytes."""
import hashlib,json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
e=ROOT/'evidence/qualification/native-owned-active-v2'
r=json.loads((e/'physical-gpu.json').read_text())
assert r['mode']=='gpu' and r['native'] is True
assert r['adapter']=={'vendor':'apple','architecture':'metal-3','isFallbackAdapter':False}
assert (r['frames'],r['channels'],r['distinctFrames'],r['changedText'],r['sourceInterventions'])==(64,3328,21,49,6)
assert 0<=r['maxCpuError']<=2e-6 and 0<=r['maxGpuError']<=2e-4
assert set(r['hashes'])=={'evidence/qualification/native-owned-active-v2/frames.tsv','tests/native_owned_active_v2.rs','scripts/native-owned-active-v2-parity.mjs','rust/native_interaction.rs','web/native-interaction.mjs'}
for name,digest in r['hashes'].items():
    path=ROOT/name
    if name.startswith(('rust/','web/')):
        path=ROOT/'benchmarks/baselines/native-owned-active-v2'/(name.replace('/','-')+'.reviewed')
    assert hashlib.sha256(path.read_bytes()).hexdigest()==digest,name
print('Physical Apple M2 projected-frame receipt: 64 frames, 3328 channels; not native output equivalence.')
