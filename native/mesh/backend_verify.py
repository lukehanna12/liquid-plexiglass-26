"""Source-bound backend profile and counterexample receipt."""
import json
from verify import ROOT,E,sha
def main():
    d=json.loads((E/'backend-receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2 / G14G'
    for p,h in d['sources'].items():assert sha((ROOT/p).read_bytes())==h
    a,b=d['profiles'];assert a['profile']=='apple-metal-webgpu' and b['profile']=='portable-webgpu'
    assert a['adapter']['vendor']=='apple' and not a['adapter']['isFallbackAdapter']
    assert b['adapter']['architecture']=='swiftshader' and b['adapter']['isFallbackAdapter']
    assert all(r['mismatches']==r['far']==0 and r['withinNativeGuard'] for r in a['report'])
    assert all(r['far']==0 for r in b['report'])
    assert sum(r['mismatches'] for r in b['report'])==6
    assert sum(not r['withinNativeGuard'] for r in b['report'])==3
    print('Physical Apple WebGPU exact coverage; portable SwiftShader 6 edge-sensitive counts and 3 finite interpolation guard failures retained')
if __name__=='__main__':main()
