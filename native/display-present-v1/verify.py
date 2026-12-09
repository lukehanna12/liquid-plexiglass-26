"""Hash-bound independent replay of owned drawables and public presentation events.
This does not predict OS compositor presentation, EDR policy, or dither.
"""
import collections,gzip,hashlib,importlib.util,json,statistics,struct,sys
from pathlib import Path
import capture
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-display-present-v1'
sha=capture.sha
load=lambda p:json.loads(p.read_bytes())
def gzjson(name):return json.loads(gzip.decompress((E/name).read_bytes()))
def normalized(x):return json.loads(capture.dump(x))
def checked(indexname,archive):
    index=load(E/indexname);data=gzip.decompress((E/archive).read_bytes());out={};pos=0
    for h,(o,n) in sorted(index.items(),key=lambda v:v[1][0]):
        assert o==pos and n in (2048,4096)
        v=data[o:o+n];assert len(v)==n and sha(v)==h
        out[h]=v;pos+=n
    assert pos==len(data)
    return out
def tone_check():
    spec=importlib.util.spec_from_file_location('pass32_independent',ROOT/'native/display-edr-v1/verify.py')
    v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
    raw=(ROOT/'evidence/qualification/native-display-edr-v1/consumer.bin').read_bytes()
    words=list(struct.iter_unpack('<23I',raw));assert len(words)==768
    n=0
    for seed in range(2):
        for phase in range(2):
            for k in range(12,16):
                r=words[(seed*383+phase*71+k*13)%len(words)]
                rgb,branch=v.consumer(dict(zip(('in','fields','out'),(r[:3],r[3:20],r[20:]))))
                assert list(rgb)==list(r[20:])
                n+=3
    return n
def p3_check():
    D=ROOT/'evidence/qualification/native-display-edr-v1'
    prior=load(D/'receipt.json')
    read=lambda name:[json.loads(x) for x in gzip.decompress((D/(name+'.jsonl.gz')).read_bytes()).splitlines()]
    mounted={};baseline=collections.Counter();patterns=set()
    for seed in range(2):
        for rep in 'ab':
            suff=f'{seed}-{rep}'
            for name in ('bitmap-'+suff,'mounted-'+suff):
                p=D/(name+'.jsonl.gz');assert sha(p.read_bytes())==prior['inputs'][p.name]
            b=read('bitmap-'+suff)
            B={(r['space'],r['index'],r['source'],r['actual']):r['words'] for r in b}
            for row in read('mounted-'+suff):
                if row['dest']!=1 or not row['tag'] or not row['tone']:continue
                for i,p in enumerate(row['frames'][1]):
                    k=(seed,i,row['tag']);assert k not in mounted or mounted[k]==p;mounted[k]=p
                    q=[capture.hw(capture.fv(v)) for v in B[1,i,row['tag'],1]]
                    z=[capture.hw(capture.fv(v))-int(abs(capture.hv(capture.hw(capture.fv(v))))>abs(capture.fv(v))) for v in B[1,i,row['tag'],1]]
                    baseline['words']+=4;baseline['nearestResiduals']+=sum(a!=b for a,b in zip(p,q))
                    baseline['towardZeroResiduals']+=sum(a!=b for a,b in zip(p,z))
                    for j,(a,b) in enumerate(zip(p,q)):
                        if a!=b:patterns.add((seed,i,row['tag'],j,a,b))
    baseline['distinctResiduals']=len(patterns)
    assert dict(baseline)==dict(words=2048,nearestResiduals=240,towardZeroResiduals=656,distinctResiduals=15)
    result={'historical':dict(baseline)}
    for name,n in [('ci-p3.json.gz',256),('cg-p3.json.gz',192)]:
        d=gzjson(name);rows=d['rows'];assert len(rows)==d['cases']==n and d['repeatedExactly']
        counts=collections.defaultdict(collections.Counter);seen=set()
        for r in rows:
            p=mounted[r['seed'],r['index'],r['tag']]
            if name.startswith('ci'):
                k=(r['working'],r['workingHalf'],r['mode'])
                c=counts[str(k)];c['floatToHalfResiduals']+=sum(a!=capture.hw(capture.fv(b)) for a,b in zip(p,r['f32']))
                c['halfResiduals']+=sum(a!=b for a,b in zip(p,r['f16']))
            else:
                k=(r['source'],r['bits']);c=counts[str(k)]
                v=r['words'] if r['bits']==16 else [capture.hw(capture.fv(w)) for w in r['words']]
                c['residuals']+=sum(a!=b for a,b in zip(p,v))
            c['words']+=4
            key=(r['seed'],r['index'],r['tag'],*k);assert key not in seen;seen.add(key)
        assert normalized(dict(counts))==d['variants'];result[name]=d['variants']
    return result
def timing(rows,link=False):
    out=collections.defaultdict(collections.Counter)
    for r in rows:
        if link and r['kind']!='linkUpdate':continue
        if not link and r['kind']!='frame':continue
        key=f"{r['rate']}/{r['skipMode']}" if link else str(r['cadence'])
        c=out[key];c['opportunities']+=1
        if link and not r['submitted']:c['skipped']+=1;continue
        c['submitted']+=1;cb=r['callbacks'];assert len(cb)==1
        t=cb[0];assert t['id']==r['drawableID'] and t['callbackTime']>=r['submit']
        if t['time']>0:
            assert t['time']>=r['submit']
            c['positive']+=1
            if t['time']<r['complete']:c['positiveBeforeCPUWaitReturn']+=1
        else:assert t['time']==0;c['zero']+=1
    return {k:dict(v) for k,v in sorted(out.items())}
def verify(record=False):
    m=load(E/'capture-receipt.json');manual=gzjson('observations.json.gz');blobs=checked('index.json','output.bin.gz')
    for name,h in m['files'].items():assert sha((E/name).read_bytes())==h
    s=capture.analyze(ROOT,manual,blobs)
    assert all(normalized(s[k])==m[k] for k in s)
    assert len(manual)==240 and all(r['kind']=='frame' and len(r['callbacks'])==1 for r in manual)
    assert set(blobs)=={r['outputSHA256'] for r in manual}
    assert s['residualFrames']==[] and sum(f['words'] for f in s['formats'].values())==491520
    assert s['counts']['sameSourceTemporalPairs']==160 and s['counts'].get('temporalResidualPairs',0)==0
    assert s['counts']['crossCadenceRepeatGroups']==20 and s['counts']['crossCadenceRepeatResidualGroups']==0
    assert s['counts']['changedSourcePairs']==s['counts']['changedOutputPairs']==40
    assert s['counts']['callbacks']==240 and s['counts']['positivePresentation']==198 and s['counts']['zeroPresentation']==42
    assert s['counts']['scheduledPositive']==100 and s['counts'].get('beforeRequested',0)==0
    assert sum(f['constantPatchResidualPixels'] for f in s['formats'].values())==0
    groups={}
    for r in manual:
        k=(r['seed'],r['phase'],r['format']);v=blobs[r['outputSHA256']]
        assert k not in groups or groups[k]==v;groups[k]=v
    s8,xr=capture.tables(ROOT)
    for seed in range(2):
        for phase in range(2):assert m['sourceSHA256'][f'{seed}-{phase}']==sha(capture.sources(ROOT,seed,phase))
    link=gzjson('link-observations.json.gz');lb=checked('link-index.json','link-outputs.bin.gz')
    lc=collections.Counter();used=set();errors=[];bycase=collections.defaultdict(list);cases={}
    for r in link:
        k=(r['seed'],r['repeat'],r['format'],r['rate'],r['skipMode'])
        if r['kind']=='linkCase':
            assert k not in cases;cases[k]=r['observedUpdates'];lc['cases']+=1;lc['observedUpdates']+=r['observedUpdates'];continue
        assert r['kind']=='linkUpdate' and r['target']>0 and r['targetPresentation']>0
        assert r['phase']==(r['frame']//3)%2 and r['width']==64 and r['height']==8
        assert r['metalFormat']==[115,80,81,552,553][capture.FORMATS.index(r['format'])]
        bycase[k].append(r);lc['updates']+=1
        assert r['submitted']==(not(r['skipMode'] and r['frame']%3==2))
        if not r['submitted']:
            assert not r['callbacks'] and 'file' not in r;lc['deliberatelySkipped']+=1;continue
        assert r['textureSame'] and r['arrival']<=r['submit']<=r['complete'] and 0<r['gpuStart']<=r['gpuEnd']
        src=capture.sources(ROOT,r['seed'],r['phase']);assert sha(src)==r['sourceSHA256']
        v=lb[r['outputSHA256']];used.add(r['outputSHA256'])
        assert v==capture.encode(src,r['format'],s8,xr)==groups[r['seed'],r['phase'],r['format']]
        lc['submissions']+=1;lc['words']+=2048
        if not r['callbacks']:lc['absentCallbacks']+=1
        for c in r['callbacks']:
            assert c['id']==r['drawableID'];lc['callbacks']+=1
            if c['time']>0:
                lc['positive']+=1
                if c['time']<r['targetPresentation']:lc['beforeTargetPresentation']+=1
            else:lc['zero']+=1
    assert set(lb)==used and set(cases)==set(bycase) and len(cases)==32
    intervals=collections.defaultdict(list);target_gaps=[]
    for k,rr in bycase.items():
        assert cases[k]==len(rr)==9 and [r['frame'] for r in rr]==list(range(9))
        serials=[c['serial'] for r in rr for c in r['callbacks']];assert len(serials)==len(set(serials))
        for a,b in zip(rr,rr[1:]):
            intervals[str(k[3])].append(round((b['targetPresentation']-a['targetPresentation'])*1e9))
        target_gaps.extend(round((r['targetPresentation']-r['target'])*1e9) for r in rr)
    assert load(E/'link-receipt.json')==dict(counts=dict(lc),residualFrames=errors)
    assert dict(lc)==dict(cases=32,observedUpdates=288,updates=288,submissions=240,words=491520,callbacks=240,positive=160,zero=80,deliberatelySkipped=48)
    t={'manual':timing(manual),'displayLink':timing(link,True),
       'targetPresentationIntervalNanoseconds':{k:{'samples':len(v),'min':min(v),'median':statistics.median(v),'max':max(v)} for k,v in sorted(intervals.items())},
       'targetToPresentationNanoseconds':{'min':min(target_gaps),'median':statistics.median(target_gaps),'max':max(target_gaps)}}
    # Unique inputs and outputs are retained in explicit fixed order for cross-backend execution.
    fixture=b''.join(capture.sources(ROOT,seed,phase)+b''.join(groups[seed,phase,fmt] for fmt in capture.FORMATS) for seed in range(2) for phase in range(2))
    assert len(fixture)==98304
    if record:(E/'fixture.bin').write_bytes(fixture)
    else:assert (E/'fixture.bin').read_bytes()==fixture
    p3=p3_check();tone=tone_check()
    sources={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in sorted(Path(__file__).parent.iterdir()) if p.is_file() and p.suffix in ('.py','.m')}
    for path in ['tests/native-display-present-v1.test.mjs','tests/native_display_present.rs','scripts/native-display-present-v1-gpu-check.mjs','web/output-color.mjs','web/output-encoding.wgsl','web/native-display-edr.mjs','web/reference-white-tone-map.wgsl','rust/output_color.rs','native/display-edr-v1/verify.py','evidence/qualification/native-display-edr-v1/receipt.json','evidence/qualification/native-display-edr-v1/consumer.bin','evidence/qualification/native-bgra8-output-frontier/witness.json','evidence/qualification/native-xr-frontier/witness.json']:
        sources[path]=sha((ROOT/path).read_bytes())
    inputs={p.name:sha(p.read_bytes()) for p in sorted(E.iterdir()) if p.is_file() and p.name!='receipt.json'}
    for name,native in [('physical-gpu.json',True),('portable-gpu.json',False)]:
        g=load(E/name);assert g['native']==native
        for a in (g['toneAdapter'],g['encoderAdapter']):
            assert (a['vendor']=='apple' and not a['isFallbackAdapter']) if native else (a['architecture']=='swiftshader' and a['isFallbackAdapter'])
        assert g['fixtureSHA256']==sha(fixture) and g['toneWords']==tone and g['uniqueWords']==40960 and g['observedWords']==983040
        assert g['consumerSHA256']==sources['evidence/qualification/native-display-edr-v1/consumer.bin']
        assert g['scriptSHA256']==sources['scripts/native-display-present-v1-gpu-check.mjs']
        assert g['toneShaderSHA256']==sources['web/reference-white-tone-map.wgsl'] and g['encoderShaderSHA256']==sources['web/output-encoding.wgsl']
    receipt=dict(target=m['target'],manual=s,displayLink=dict(lc),timing=t,p3=p3,toneWords=tone,uniqueOutputWords=40960,observedOutputWords=983040,inputs=inputs,sources=sources,scope='Exact owned pre-presentation attachment quantization and public drawable/link notification joins only. Resolved tone-map outputs explicitly supplied; no automatic system compositor, post-compositor pixel words, physical dither, coefficient selection, or unrestricted scheduling proof.')
    if record:(E/'receipt.json').write_text(capture.dump(receipt))
    else:assert load(E/'receipt.json')==normalized(receipt)
    print(json.dumps({k:v for k,v in receipt.items() if k not in ('inputs','sources','p3')},sort_keys=True))
if __name__=='__main__':verify('--record' in sys.argv)
