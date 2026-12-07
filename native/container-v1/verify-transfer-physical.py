"""Verify the independent physical requalification without changing historical receipts."""
import hashlib, importlib.util, json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
P = ROOT / 'evidence/qualification/native-container-transfer-v1'
spec = importlib.util.spec_from_file_location('prior', ROOT / 'native/verify-native-material-vector-v2.py')
prior = importlib.util.module_from_spec(spec)
spec.loader.exec_module(prior)
receipt = json.loads((P / 'receipt.json').read_text())

def read(name, prefix=''):
    entry = receipt['physical'][name]
    raw = (P / entry['path']).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == entry['sha256']
    d = json.loads(raw)
    assert d['adapter']['vendor'] == 'apple' and not d['adapter']['isFallbackAdapter']
    for path, digest in d.get('sourceSHA256', {}).items():
        prior.verify_source(prefix + path, digest)
    return d

assert hashlib.sha256((P / 'optical-receipt.json').read_bytes()).hexdigest() == receipt['opticalReceiptSHA256']
d = read('transfer')
assert d['native'] and d['cases'] == 20 and d['words'] == d['exact'] == 20480 and not d['residuals']
t = d['transfer']
assert t['channels'] == 2048 and t['branches'] == t['nonzero'] == t['distinct'] == 16
assert t['changed'] == t['frames'] == 8 and 0 <= t['maxAbsoluteError'] <= 2e-4
for name, frames in [('baseline', 56), ('strengthening', 73)]:
    d = read(name)
    assert d['native'] and d['stats']['frames'] == frames and d['stats']['words'] == frames * 4096 and not d['residuals']
d = read('spatial', 'web/')
assert d['native'] and d['frames'] == 53 and d['words'] == 334848 and not d['residuals']
d = read('time-scheduling')
assert d['native'] and d['rows'] == 4431 and d['words'] == 35448 and not d['residuals']
for key, path in [('fixtureSHA256', 'evidence/qualification/native-time-scheduling-v1/replay.tsv'), ('reducerSHA256', 'web/backdrop-feedback.mjs'), ('shaderSHA256', 'web/native-compositor.wgsl')]:
    prior.verify_source(path, d[key])
d = read('feedback-reducer')
assert d['words'] == 4096 and not d['residuals']
for name, frames in [('feedback-optics', 12), ('feedback-backdrop', 4)]:
    d = read(name)
    assert d['frames'] == d['changed'] == frames and d['channels'] == 384 * frames and 0 <= d['maxAbsoluteError'] <= 2e-4
d = read('container')
assert d['count'] == 1888 and d['phaseChannels'] == 768 and d['airChannels'] == d['tintChannels'] == 512
assert all(0 <= d[k] <= 2e-4 for k in ('max', 'phaseMax', 'airMax', 'tintMax'))
print('Physical transfer 20480 native words, 2048 channels; all container, temporal, spatial, scheduling and feedback regressions verified')
