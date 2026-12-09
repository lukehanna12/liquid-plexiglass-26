"""Replay retained Pass 34B discriminators; no captured output is its own prediction."""
import collections,gzip,hashlib,json,math,struct,sys,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];E=ROOT/'evidence/qualification/native-residual-discriminator-v1-supplement'
sys.path.insert(0,str(ROOT/'native/spatial-frame-v1'))
import density as D, feedback as F
sha=lambda b:hashlib.sha256(b).hexdigest()
load=lambda p:json.loads(p.read_bytes())
gz=lambda p:json.loads(gzip.decompress(p.read_bytes()))
dump=lambda d:json.dumps(d,sort_keys=True,indent=2)+'\n'
def fragment(s,levels,x,y,w,h,sampler=F.sample):
    d,nx,ny=F.field(s,x,w);fw=F.f(abs(F.field(s,x^1,w)[0]-d))
    if s['kind']=='foreground':
        p=[.375+(x+.5)/(4*w),.4375+(y+.5)/(8*h),nx,ny,d,fw,1.]
        return list(map(F.word,F.fg.evaluate(s,levels[0],p,sampler=lambda src,uv:sampler([src],uv,0))))
    v=s['vertices'];rawx=F.f(v[4]+(v[12]-v[4])*(x+.5)/w-24)
    fw=F.h(fw);cov=F.h(F.sat(F.f(.5+F.h(-d/max(fw,F.bg.EPS)))));nn=[nx,ny]
    if s['prefix'][2]<0:d,cov,nn=0,0,[0,0]
    sd=F.bg.distance(F.f(rawx+F.bg.decoded(s)[0](64)))
    p=[[.375+(x+.5)/(4*w),.4375+(y+.5)/(8*h)],nn,d,cov,sd]
    return list(map(F.word,F.bg.evaluate(s,levels,p,'float','fused','fused','alpha-first',sampler=sampler)))
def diff(a,b):return sum(x!=y for x,y in zip(a,b,strict=True))
def density():
    cs,ms,src=D.cases();hist=gz(D.E/'readbacks.json.gz');old=load(D.E/'receipt.json')
    assert cs==load(D.E/'cases.json')
    raw=gz(E/'density-raw.json.gz');index=load(E/'density-index.json')
    assert all(sha(bytes.fromhex(v))==k for k,v in raw.items())
    keys={(r['case'],r['stage']):r['hash'] for r in index}
    assert len(keys)==len(index) and set(keys.values())==set(raw)
    stats=collections.Counter();res=[];conditional=[];sampler_inputs={}
    for c,(name,stages,caps) in zip(cs,hist,strict=True):
        assert name==c['name'];w,h=c['width'],c['height']
        orig=F.predict(ms[c['sources'][0]],src[ms[c['sources'][0]]['source']])
        dest=c['initial']
        for i,(s,b) in enumerate(zip(c['stages'],stages,strict=True)):
            native=F.words(bytes.fromhex(b));stats['historicalStageWords']+=len(native)
            if 'captureBase' in s:
                levels=[F.words(bytes.fromhex(v)) for v in caps[str(i)]]
                pred=F.predict(dict(width=w,height=h,mipWidth=16,mipHeight=16,base=s['captureBase'],limits=[0,0,w-1,h-1],noBase=False),F.raw(dest))
                assert levels==pred
                stats['historicalCaptureWords']+=sum(map(len,levels))
            else:levels=orig
            optical=s['kind'] in ('foreground','background')
            if optical:
                blob=F.words(bytes.fromhex(raw[keys[name,i]]));assert len(blob)==len(native)
            for y in range(h):
                for x in range(w):
                    j=(y*w+x)*4;d=dest[j:j+4];want=native[j:j+4]
                    a,b,ww,hh=s['scissor'];covered=a<=x<a+ww and b<=y<b+hh
                    if not covered:
                        assert d==want
                        if optical:
                            stats['unblendedOutsideWords']+=4
                            stats['outsideNonzeroWords']+=sum(v!=0 for v in blob[j:j+4])
                        continue
                    if optical:
                        color=fragment(s,levels,x,y,w,h)
                        actual=blob[j:j+4]
                        stats['unblendedCoveredWords']+=4
                        err=diff(color,actual);stats['unblendedResiduals']+=err
                        rb=F.blend(actual,d,'over','resolved');stats['rawReblendResiduals']+=diff(rb,want)
                        assert rb==want,(name,i,x,y)
                        if err:res.append(dict(case=name,stage=i,x=x,y=y,predicted=color,native=actual))
                        pred=F.blend(color,d,'over','resolved')
                    elif s['kind'] in ('vibrant','backdrop'):
                        pred=F.vibrant(s,d if s['kind']=='vibrant' else c['initial'][j:j+4],d)
                    elif s['kind']=='highlight':
                        color=F.highlight(s,x,w);pred=d if color is None else F.blend(color,d,'over','resolved')
                    else:
                        assert s['kind']=='mask'
                        dis,_,_=F.field(s,x,w);fw=F.h(abs(F.field(s,x^1,w)[0]-dis));cov=F.h(F.sat(F.f(.5+F.h(-dis/max(fw,F.bg.EPS)))))
                        pred=F.blend([F.word(F.h(cov*s['coverage']))]*4,d,'in','resolved')
                    err=diff(pred,want)
                    stats['conditionalModelResiduals']+=err
                    if err:
                        assert optical
                        conditional.append(dict(case=name,stage=i,x=x,y=y,predicted=pred,native=want))
            if optical:sampler_inputs[name,i]=(c,s,levels)
            dest=native
    assert dict(stats)==dict(historicalStageWords=376832,historicalCaptureWords=53760,unblendedCoveredWords=157056,unblendedResiduals=20,rawReblendResiduals=0,conditionalModelResiduals=11,unblendedOutsideWords=39552,outsideNonzeroWords=9888)
    assert old['stats']['words']-old['stats']['exact']==29
    assert len(res)==7 and len(conditional)==6
    # Only the original 29-word unconditional counterexample remains;
    # the other 18 words are downstream propagation on this conditional comparison.
    return dict(counts=dict(stats),historicalResiduals=29,propagatedResiduals=18,fragmentResidualPixels=res,conditionalResidualPixels=conditional),sampler_inputs
def uniform_controls():
    d=gz(E/'constant-observations.json.gz');cs,_,_=D.cases()
    orig=next(c for c in cs if c['name']=='discovery-feedback-3-density4')
    stats=collections.defaultdict(collections.Counter)
    assert len(d)==24
    for j,r in enumerate(d):
        split='discovery' if j<12 else 'heldout';alphas=[.25,.5,.75,1] if j<12 else [.1875,.375,.625,.875]
        a=alphas[j%12//3];off=[0,1/1024,-1/1024][j%3]
        assert r['case']==dict(name=f'{split}-{j%12//3}-{j}',alpha=a,offset=off,source=list(map(F.word,[a*.25,a*.5,a*.75,a])))
        s=dict(orig['stages'][0]);s['vertices']=list(s['vertices'])
        for k in range(4):s['vertices'][k*8+4]+=off
        w,h=orig['width'],orig['height'];raw=bytes.fromhex(r['rawHex'])
        assert sha(raw)==r['rawSHA256'];native=F.words(raw);assert len(native)==w*h*4
        levels=[r['case']['source']*((32>>l)**2) for l in range(3)]
        for y in range(h):
            for x in range(125,134):
                a0,b,ww,hh=s['scissor']
                if not(a0<=x<a0+ww and b<=y<b+hh):continue
                j=(y*w+x)*4
                stats[split]['coveredWords']+=4
                stats[split]['residuals']+=diff(fragment(s,levels,x,y,w,h),native[j:j+4])
    assert dict(stats)==dict(discovery={'coveredWords':5184,'residuals':0},heldout={'coveredWords':5184,'residuals':0})
    return dict(stats)
def taps(inputs,d):
    r=gz(E/'tap-report.json.gz');stats=collections.Counter()
    assert len(r['cases'])==len(r['observations'])==3
    for c,o in zip(r['cases'],r['observations'],strict=True):
        name,i=c['name'].rsplit('-',1);i=int(i);case,s,levels=inputs[name,i]
        assert [F.raw(p).hex() for p in levels]==o['sourceWords']
        pix=set()
        for v in d['fragmentResidualPixels']:
            if (v['case'],v['stage'])!=(name,i):continue
            for x in (v['x']-1,v['x'],v['x']+1):
                a,b,ww,hh=s['scissor']
                if a<=x<a+ww:pix.add((x,v['y']))
        points=[];pred=[]
        def sample(ls,uv,lod):
            v=F.sample(ls,uv,lod);points.append([F.f(uv[0]),F.f(uv[1]),F.f(lod)]);pred.extend(map(F.word,v));return v
        for x,y in sorted(pix):fragment(s,levels,x,y,case['width'],case['height'],sample)
        assert points==c['points']
        assert sha(F.raw(o['nativeWords']))==o['rawSHA256']
        stats['words']+=len(pred);stats['residuals']+=diff(pred,o['nativeWords'])
    assert dict(stats)==dict(words=528,residuals=0)
    return dict(stats)
def f(w):return struct.unpack('<f',struct.pack('<I',w))[0]
def hw(v):return struct.unpack('<H',struct.pack('<e',v))[0]
def hv(v):return struct.unpack('<e',struct.pack('<H',v))[0]
def interval(w):
    x=hv(w);u=w&0x7fff
    if u==0:return -2**-25,2**-25
    a=hv(u-1);b=hv(u+1);lo=(a+abs(x))/2;hi=(b+abs(x))/2
    return (-hi,-lo) if w&0x8000 else (lo,hi)
def factor_interval(base,want):
    lo,hi=0.,math.inf
    for x,w in zip(base,want):
        a,b=interval(w)
        if not x:
            if not a<=0<=b:return None
            continue
        a,b=sorted((a/x,b/x));lo=max(lo,a);hi=min(hi,b)
        if lo>hi:return None
    return lo,hi
def p3():
    rows=gz(E/'p3-controls.json.gz');prior=ROOT/'evidence/qualification/native-display-edr-v1'
    historic={};reference=load(prior/'receipt.json')
    for seed in range(2):
        for rep in 'ab':
            p=prior/f'mounted-{seed}-{rep}.jsonl.gz';assert sha(p.read_bytes())==reference['inputs'][p.name]
            for r in map(json.loads,gzip.decompress(p.read_bytes()).splitlines()):
                if r['dest']==1 and r['tag'] and r['tone']:
                    k=(seed,r['tag']);v=r['frames'][1];assert k not in historic or historic[k]==v;historic[k]=v
    lookup={(r['seed'],r['tag'],r['mode']):r for r in rows};assert len(rows)==len(lookup)==72
    counts=collections.defaultdict(collections.Counter);scalar=collections.Counter();unstable=[];patterns=[]
    for seed in range(4):
        for tag in (2,4):
            base=lookup[seed,tag,0]['frames'][1]
            if seed<2:assert base==historic[seed,tag]
            group='historical' if seed<2 else 'heldout'
            for m in range(9):
                r=lookup[seed,tag,m]
                assert len(r['operands'])==8 and len(r['frames'])==3
                for frame in (1,2):
                    for i,(a,b) in enumerate(zip(base,r['frames'][frame],strict=True)):
                        if m>=7:
                            alpha=f(r['operands'][i]['srgbBitmap'][3]);b=[hw(hv(v)*alpha) for v in b[:3]]+[hw(alpha)]
                        c=counts[f'{m}/{frame}'];c[group+'Words']+=4;c[group+'Residuals']+=diff(a,b)
                        if m==0 and frame==1:
                            p=[hw(f(v)) for v in r['operands'][i]['p3Bitmap']];counts['bitmap'][group+'Words']+=4;counts['bitmap'][group+'Residuals']+=diff(a,p)
                            if p!=a:patterns.append(dict(seed=seed,tag=tag,index=i,mounted=a,bitmap=p))
                if r['frames'][1]!=r['frames'][2]:unstable.append([seed,tag,m,diff([v for p in r['frames'][1] for v in p],[v for p in r['frames'][2] for v in p])])
            row=lookup[seed,tag,0];pre=lookup[seed,tag,5];raw=lookup[seed,tag,6]['frames'][1]
            for i,w in enumerate(base):
                s=list(map(f,row['operands'][i]['sent']));p=list(map(f,pre['operands'][i]['sent']));sb=list(map(f,row['operands'][i]['srgbBitmap']));a=s[3]
                if not a:continue
                k=max(range(3),key=lambda j:abs(s[j]));ratio=sb[k]/(s[k]*a)
                for name,source in [('convertedFloat',[x*a for x in p[:3]]),('unmappedHalf',list(map(hv,raw[i][:3])))]:
                    iv=factor_interval(source,w[:3]);scalar[name+'Cases']+=1
                    if iv is None:scalar[name+'ImpossibleScalar']+=1
                    elif not iv[0]<=ratio<=iv[1]:scalar[name+'BitmapFactorOutside']+=1
    assert counts['bitmap']==dict(historicalWords=128,historicalResiduals=15,heldoutWords=128,heldoutResiduals=13)
    assert counts['5/1']==dict(historicalWords=128,historicalResiduals=0,heldoutWords=128,heldoutResiduals=0)
    assert len(unstable)==56
    assert dict(scalar)==dict(convertedFloatCases=56,unmappedHalfCases=56,convertedFloatBitmapFactorOutside=9,unmappedHalfBitmapFactorOutside=27,convertedFloatImpossibleScalar=13)
    return dict(counts=dict(counts),scalarIntervals=dict(scalar),patterns=patterns,changedSecondFrames=unstable)
def verify(record=False):
    for script in ("density_candidates.py","p3_arithmetic.py","p3_intervals.py","p3_matrices.py"):
        subprocess.run([sys.executable,str(Path(__file__).with_name(script))],check=True,stdout=subprocess.DEVNULL)
    d,inputs=density()
    result=dict(target='25F80 / Apple M2 / G14G',density=d,constant=uniform_controls(),taps=taps(inputs,d),p3=p3(),scope='Owned explicitly bound optical fragment versus blend; conditional reblend uses native fragments and prior attachments, not an unconditional independent frame solution. Explicit sampler replay is not actual internal tap lineage. Tagged P3 public native interventions are not independent tone-map prediction. All historical residuals retained. No status promotion or runtime correction.')
    result['inputs']={p.name:sha(p.read_bytes()) for p in sorted(E.iterdir()) if p.is_file() and p.name!='receipt.json'}
    sources=[p for p in sorted(Path(__file__).parent.iterdir()) if p.is_file() and p.suffix in ('.py','.swift','.m')]
    paths=['native/spatial-frame-v1/Feedback.swift','native/spatial-frame-v1/Capture.m','native/spatial-frame-v1/Capture.h','native/spatial-frame-v1/density.py','native/spatial-frame-v1/feedback.py','native/spatial-frame-v1/spatial_replay.py','native/compositor-lineage-v1/Blend.swift','native/compositor-lineage-v1/blend.py','native/compositor-lineage-v1/Sample.swift','native/compositor-lineage-v1/sample.py','native/compositor-lineage-v1/mip_stages.py','native/foreground-v1/edge.py','native/background-v1/spatial.py','native/background-v1/replay.py','native/source-v1/arithmetic.py','evidence/qualification/native-spatial-density-v1/receipt.json','evidence/qualification/native-spatial-density-v1/readbacks.json.gz','evidence/qualification/native-display-edr-v1/receipt.json']
    sources.extend(ROOT/p for p in paths)
    result['sourceSHA256']={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in sources}
    if record:(E/'receipt.json').write_text(dump(result))
    else:assert load(E/'receipt.json')==result
    print(json.dumps(dict(density=d['counts'],constant=result['constant'],taps=result['taps'],p3=result['p3']['counts']['bitmap'],scalar=result['p3']['scalarIntervals']),sort_keys=True))
if __name__=='__main__':verify('--record' in sys.argv)
