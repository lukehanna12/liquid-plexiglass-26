"""Independent exact rational reference-white replay and owned-surface lineage.
No captured output is used as its own prediction. The selected native state
is explicit; system-compositor and unrestricted coefficient generation remain open.
"""
import argparse, collections, gzip, hashlib, json, struct, sys
from pathlib import Path
from functools import lru_cache
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-display-edr-v1'
sys.path.insert(0,str(ROOT/'native/environment'))
from power_interval import endpoint, unpack, pack, evaluate
sha=lambda b:hashlib.sha256(b).hexdigest()
read=lambda name: [json.loads(l) for l in gzip.decompress((E/(name+'.jsonl.gz')).read_bytes()).splitlines()]
f=lambda w:struct.unpack('<f',struct.pack('<I',w))[0]
w=lambda v:struct.unpack('<I',struct.pack('<f',v))[0]
half=lambda x:struct.unpack('<H',struct.pack('<e',x))[0]
def towardzero(x):
    h=half(x)
    return h-int(abs(struct.unpack('<e',struct.pack('<H',h))[0])>abs(x))
def same(a,b):return sum(x!=y for x,y in zip(a,b,strict=True))
mul=lambda a,b:evaluate(4,a,b,0)
add=lambda a,b:evaluate(3,a,b,0)
fma=lambda a,b,c:evaluate(0,a,b,c)
divide=lambda a,b:evaluate(5,a,b,0)
sqrt=lambda a:evaluate(10,a,0,0)
@lru_cache(maxsize=None)
def power(x,g):
    base,_=unpack(x,32);exponent,_=unpack(g,32)
    assert base>0 and 0<exponent<=1
    p,q=exponent.numerator,exponent.denominator.bit_length()-1
    assert exponent.denominator==1<<q
    for k in (64,96,160,256):
        lo=pack(endpoint(base,p,q,k,False),32)
        hi=pack(endpoint(base,p,q,k,True),32)
        if lo==hi:return lo
    raise ArithmeticError('unresolved exact power rounding cell')
def consumer(row):
    scale,slope,peak,target,intercept,extension,g,knee,p0,p1,p2,a,b,c,d,inv,floor=row['fields']
    x=[mul(v,scale) for v in row['in']];m=max([*x,floor],key=f)
    if f(m)<=f(knee):y=mul(m,slope);branch='linear'
    elif f(m)>=f(peak):y=fma(extension,m,intercept);branch='extension'
    else:
        t=mul(add(sqrt(fma(a,m,b)),c),d);u=add(w(1),t^0x80000000)
        z=mul(mul(t,add(u,u)),p1)
        y=fma(mul(t,t),p2,fma(mul(u,u),p0,z));branch='curve'
    if g!=w(1):y=mul(power(mul(y,inv),g),target)
    ratio=divide(y,m)
    return [mul(v,ratio) for v in x],branch
PALETTES=[
[[.125,.5,1,1],[1,1.5,2,1],[2,3,4,1],[-.25,.5,2,1],[.125,.75,1.5,.5],[.5,1,2,.5],[.25,.5,1,.25],[0,0,0,0]],
[[.0625,.625,1.25,1],[.75,2.5,3.5,1],[.125,4,1.5,1],[-.5,1.25,.125,1],[.25,.625,2.75,.75],[1.25,2.25,3.25,.25],[.5,.125,1.5,.125],[0,0,0,0]]]
def valid_screen(s):
    assert s['available'] and s['visible'] and not any(s[k] for k in ('key','main','appActive'))
    assert 1<=s['current']<=s['potential'] and s['scale']>0
def run():
    counts=collections.Counter();branches=collections.Counter();states=set();heads=set();raw=bytearray()
    for seed in (0,1):
        old=None
        for rep in 'ab':
            suffix=f'{seed}-{rep}'
            bitmap=read('bitmap-'+suffix);trace=read('trace-'+suffix);tone=read('tone-'+suffix)
            mounted=read('mounted-'+suffix);unmounted=read('offscreen-'+suffix)
            drawable=read('drawable-'+suffix);mapped=read('mapped-'+suffix)
            assert len(bitmap)==len(tone)==640 and len(trace)==192
            assert len(mounted)==len(unmounted)==72 and len(drawable)==len(mapped)==4
            assert bitmap==read('trace-bitmap-'+suffix)
            trace_clean=[{k:v for k,v in r.items() if k!='thread'} for r in trace]
            if old:assert old==(bitmap,tone,trace_clean)
            old=(bitmap,tone,trace_clean)
            expected_calls=[]
            for case,r in enumerate(bitmap):
                assert r['seed']==seed and r['initial']==0 and r['accepted'] and r['colorTag']==r['source']
                assert r['actual']==(0 if r['requested']<=0 else max(1,r['requested']))
                assert case==((r['space']*8+r['index'])*5+int(r['source']))*8+[-1,0,.5,1,1.0490882396697998,2,3,4].index(r['requested'])
                if 0<r['actual']<r['source']:expected_calls.append(case)
                counts['publicBitmapRequests']+=1
            assert [r['case'] for r in trace]==expected_calls
            assert len(set(r['thread'] for r in trace))==1
            for r in trace:
                q,branch=consumer(r);assert q==r['out'],(suffix,r['case'],q,r['out'])
                raw.extend(struct.pack('<23I',*(r['in']+r['fields']+r['out'])))
                branches[branch]+=1;states.add(tuple(r['fields']));counts['consumerCalls']+=1
            B={(r['space'],r['index'],r['source'],r['actual']):r['words'] for r in bitmap}
            T={(r['index'],r['source'],r['target'],r['mode']):r['words'] for r in tone}
            counts['coreImageRequests']+=len(tone)
            for r in unmounted:
                assert not any(v for pixel in r['words'] for v in pixel);counts['unmountedZeroWords']+=32
            for r in mounted:
                valid_screen(r['screen']);assert r['words']==r['frames'][2]
                assert not any(v for pixel in r['frames'][0] for v in pixel)
                enabled=bool(r['tag'] and r['tone']);target=1 if enabled else 0
                for i,(s,pixel) in enumerate(zip(r['states'],r['frames'][1],strict=True)):
                    assert s['tag']==r['tag'] and s['rgba']==PALETTES[seed][i]
                    q=B[(r['dest'],i,r['tag'],target)]
                    err=same(pixel,[half(f(v)) for v in q])
                    counts['mountedWords']+=4
                    counts['mountedResiduals']+=err
                    if enabled and r['dest']==1:counts['taggedP3Residuals']+=err;counts['taggedP3Words']+=4
                    else:assert err==0
                    if enabled and r['dest']==0:
                        assert pixel==[half(f(v)) for v in T[i,r['tag'],1,0]]
                        counts['coreImageToMountedWords']+=4
            for r in drawable+mapped:
                assert r['textureSame'] and r['format']==115 and r['width']==64 and r['height']==16
                assert r['request']<=r['submit']<=r['completed']
                for k in ('before','immediate','completeState','after'):
                    valid_screen(r[k]);heads.add(r[k]['current'])
                if r['presented']>0:
                    assert r['presented']>=r['submit'] and r['drawableID']==r['callbackID']
                    counts['drawableCallbacks' if r in drawable else 'mappedCallbacks']+=1
                else:assert r['callbackID'] in (0,r['drawableID'])
            for r in drawable:
                for rgba,pixel in zip(PALETTES[seed],r['words'],strict=True):
                    assert pixel==[half(x*rgba[3]) for x in rgba[:3]]+[half(rgba[3])]
                    counts['drawableWords']+=4
            for r in mapped:
                valid_screen(r['sampled'])
                assert r['requestedTarget']==(1 if r['phase'] in (0,3) else r['sampled']['current'])
                for i,(values,pixel) in enumerate(zip(r['mappedWords'],r['words'],strict=True)):
                    assert values==B[(0,i,4,r['requestedTarget'])]
                    assert pixel==[towardzero(f(v)) for v in values]
                    counts['mappedBitmapWords']+=4;counts['mappedDrawableWords']+=4
    assert bytes(raw)==(E/'consumer.bin').read_bytes()
    assert counts['consumerCalls']==768 and len(states)==9
    assert counts['mountedWords']==9216 and counts['mountedResiduals']==counts['taggedP3Residuals']==240
    assert counts['drawableWords']==counts['mappedDrawableWords']==512
    assert counts['drawableCallbacks']==12 and counts['mappedCallbacks']==0
    for name,native in [('physical-gpu',True),('portable-gpu',False)]:
        r=json.loads((E/(name+'.json')).read_bytes());assert r['native']==native
        if native:assert r['adapter']['vendor']=='apple' and not r['adapter']['isFallbackAdapter']
        assert r['calls']==768 and r['words']==2304 and r['residuals']==r['maxULP']==0
        for field,path in [('consumerSHA256',E/'consumer.bin'),('shaderSHA256',ROOT/'web/reference-white-tone-map.wgsl'),('runtimeSHA256',ROOT/'web/native-display-edr.mjs')]:
            assert r[field]==sha(path.read_bytes())
    for name,residuals in [('builtin',904),('integer-partial',656),('exp',800)]:
        r=json.loads((E/('rejected-'+name+'-gpu.json')).read_bytes())
        assert r['residuals']==residuals and r['maxULP']==10
        assert r['shaderSHA256']==sha((Path(__file__).parent/('rejected-'+name+'.wgsl')).read_bytes())
    inputs={p.name:sha(p.read_bytes()) for p in sorted(E.iterdir()) if p.is_file() and p.name!='receipt.json'}
    sources={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in sorted(Path(__file__).parent.iterdir()) if p.is_file()}
    for path in ('web/native-display-edr.mjs','web/reference-white-tone-map.wgsl','rust/output_color.rs','tests/native-display-edr-v1.test.mjs','tests/native_display_edr.rs','scripts/native-display-edr-v1-gpu-check.mjs','native/environment/power_interval.py','native/numeric/exact.py','native/feedback-v1/Reducer.wgsl','evidence/qualification/native-output-producer-v1/receipt.json'):
        sources[path]=sha((ROOT/path).read_bytes())
    return dict(target='25F80 / Apple M2 / G14G',counts=dict(counts),consumerWords=2304,consumerResiduals=0,branches=dict(branches),resolvedStates=len(states),observedCurrentHeadrooms=sorted(heads),inputs=inputs,sources=sources,limitations='Owned explicit bitmap/CARenderer/drawable only. No same-resource post-compositor active-display witness; mapped positive presentation timestamps absent. Coefficient construction and general target libm identity not established; tagged P3 ordering residuals retained.')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--record',action='store_true');a=p.parse_args()
    r=run();out=E/'receipt.json'
    if a.record:out.write_text(json.dumps(r,sort_keys=True,indent=2)+'\n')
    else:assert json.loads(out.read_bytes())==r
    print(json.dumps({k:v for k,v in r.items() if k not in ('sources','inputs')},sort_keys=True))
