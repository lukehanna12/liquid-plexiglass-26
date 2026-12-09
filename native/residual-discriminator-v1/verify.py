"""Independent replay of Pass 34B's retained diagnostic controls.

No new numerical law is qualified here. Native fragments are used only in
conditional blend replay; unconditional prediction starts at declared inputs.
"""
import collections,gzip,hashlib,json,struct,sys
from fractions import Fraction
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent
E=ROOT/'evidence/qualification/native-residual-discriminator-v1'
sys.path.insert(0,str(ROOT/'native/spatial-frame-v1'))
import density as D,feedback as F
sha=lambda b:hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_bytes())
def gz(p):return json.loads(gzip.decompress(p.read_bytes()))
def norm(v):return json.loads(json.dumps(v))
def same(a,b):return sum(x!=y for x,y in zip(a,b,strict=True))
def fragment(s,x,y,W,H,levels):
    d,nx,ny=F.field(s,x,W);fw=F.h(abs(F.field(s,x^1,W)[0]-d))
    if s['kind']=='foreground':
        p=[.375+(x+.5)/(4*W),.4375+(y+.5)/(8*H),nx,ny,d,F.f(abs(F.field(s,x^1,W)[0]-d)),1.]
        q=F.fg.evaluate(s,levels[0],p,sampler=lambda src,uv:F.sample([src],uv,0))
    else:
        v=s['vertices'];rawx=F.f(v[4]+(v[12]-v[4])*(x+.5)/W-24)
        cov=F.h(F.sat(F.f(.5+F.h(-d/max(fw,F.bg.EPS)))));n=[nx,ny]
        if s['prefix'][2]<0:d,cov,n=0,0,[0,0]
        p=[[.375+(x+.5)/(4*W),.4375+(y+.5)/(8*H)],n,d,cov,F.bg.distance(F.f(rawx+F.bg.decoded(s)[0](64)))]
        q=F.bg.evaluate(s,levels,p,'float','fused','fused','alpha-first',sampler=F.sample)
    return p,list(map(F.word,q))
def density():
    C=gz(E/'density-discriminator.json.gz');cs,ms,src=D.cases()
    assert cs==load(D.E/'cases.json');hist=gz(D.E/'readbacks.json.gz')
    raw={h:bytes.fromhex(v) for h,v in C['blobs'].items()};used=set()
    assert all(sha(b)==h for h,b in raw.items())
    def get(h):used.add(h);return raw[h]
    counts=collections.Counter();detail=[];unconditional=[];captureResiduals=0;total=0
    for c,row,(name,stages,captures) in zip(cs,C['records'],hist,strict=True):
        assert c['name']==row['name']==name
        W,H=c['width'],c['height'];prev=c['initial']
        n=c['sources'][0];original=F.predict(ms[n],src[n+'.bin'])
        pred,pcap=F.expected(c,ms,src)
        for i,(s,rr,historical) in enumerate(zip(c['stages'],row['stages'],stages,strict=True)):
            assert rr['stage']==i
            b=get(rr['output']);assert b.hex()==historical
            actual=F.words(b);total+=len(actual)
            bad=[[j,a,b] for j,(a,b) in enumerate(zip(pred[i],actual,strict=True)) if a!=b]
            if bad:unconditional.append([name,i,bad])
            if 'captureBase' in s:
                vals=[get(h) for h in rr['capture']];assert [x.hex() for x in vals]==captures[str(i)]
                levels=[F.words(x) for x in vals]
                captureResiduals+=sum(same(a,b) for a,b in zip(levels,pcap[i],strict=True))
            else:levels=original
            if s['kind'] in ('foreground','background'):
                fr=F.words(get(rr['fragment']));assert len(fr)==len(actual)
                x0,y0,w,h=s['scissor']
                for y in range(y0,y0+h):
                    for x in range(x0,x0+w):
                        j=(y*W+x)*4;p,calc=fragment(s,x,y,W,H,levels)
                        observed=fr[j:j+4];dst=prev[j:j+4];out=actual[j:j+4]
                        rebuilt=F.blend(observed,dst,'over','resolved');conditional=F.blend(calc,dst,'over','resolved')
                        counts['fragmentWords']+=4;counts['blendWords']+=4
                        counts['fragmentResiduals']+=same(observed,calc);counts['blendResiduals']+=same(out,rebuilt)
                        counts['conditionalResiduals']+=same(out,conditional)
                        if observed!=calc or rebuilt!=out:detail.append(dict(name=name,stage=i,x=x,y=y,kind=s['kind'],point=p,fragment=observed,predicted=calc,destination=dst,native=out,blendFromNative=rebuilt,blendFromPredicted=conditional))
            prev=actual
    assert used==set(raw)
    assert dict(counts)==C['counts']==dict(fragmentWords=157056,blendWords=157056,fragmentResiduals=20,blendResiduals=0,conditionalResiduals=11)
    assert detail==C['detail'] and len(detail)==7
    assert unconditional==load(D.E/'receipt.json')['residuals']
    assert total==376832 and sum(len(r[-1]) for r in unconditional)==29 and captureResiduals==0
    return dict(counts=counts,unconditionalWords=total,unconditionalResiduals=29,captureResiduals=captureResiduals,fragmentPixels=len(detail))
def cell(w):
    v=Fraction(F.val(w));a=Fraction(F.val(w-1)) if w&0x7fff else -Fraction(F.val(1));b=Fraction(F.val(w+1))
    return sorted(((v+a)/2,(v+b)/2))
def interval(w,x):
    if x==0:return (None,None) if w in (0,0x8000) else (Fraction(1),Fraction(0))
    lo,hi=cell(w);return tuple(sorted((lo/x,hi/x)))
def intersect(ints):
    return max((a for a,b in ints if a is not None),default=Fraction(0)),min((b for a,b in ints if b is not None),default=Fraction(100))
def p3():
    d=gz(E/'p3-routing.json.gz');rows=d['rows'];assert d['cases']==48 and d['runs']==2 and len(rows)==48
    B={(r['seed'],r['tag'],r['mode']):r for r in rows};assert len(B)==48
    prior=ROOT/'evidence/qualification/native-display-edr-v1'
    oldReceipt=load(prior/'receipt.json')
    old={}
    for seed in (0,1):
        p=prior/f'mounted-{seed}-a.jsonl.gz';assert sha(p.read_bytes())==oldReceipt['inputs'][p.name]
        for r in (json.loads(l) for l in gzip.decompress(p.read_bytes()).splitlines()):
            if r['tag'] and r['range']==0 and r['tone']==1:old[seed,r['tag'],r['dest']]=r
    f=lambda w:struct.unpack('<f',struct.pack('<I',w))[0]
    cnt=collections.defaultdict(collections.Counter);alpha=collections.defaultdict(collections.Counter)
    intervalCounts=collections.Counter()
    for seed in range(4):
        for tag in (2,4):
            base=B[seed,tag,0]
            for mode in range(6):
                r=B[seed,tag,mode];a,b=r['frames'][1:]
                assert not any(v for p in r['frames'][0] for v in p)
                assert len(a)==len(b)==len(r['metadata'])==8
                c=cnt[f'mode{mode}'];ac=alpha[str(mode)]
                c['frame1To2Residuals']+=sum(same(x,y) for x,y in zip(a,b))
                group='historical' if seed<2 else 'heldout'
                for i,(p,q) in enumerate(zip(a,base['frames'][1])):
                    m=r['metadata'][i];target='srgbBitmap' if mode>=4 else 'p3Bitmap' if mode!=1 else 'retagBitmap'
                    c[group+'Words']+=4;c[group+'ToOwnBitmap']+=same(p,[F.word(f(w)) for w in m[target]])
                    if mode<4:c[group+'ToOriginalP3']+=same(p,q)
                    if seed<2 and mode in (0,4):
                        ref=old[seed,tag,1 if mode==0 else 0]
                        c['oldFrame1Residuals']+=same(p,ref['frames'][1][i])
                    ac['frameAccumulationResiduals']+=same(b[i],F.blend(p,p,'over','resolved'))
                    ac['frameAccumulationWords']+=4
                    if seed<2 and mode==0 and m['rgba'][3]:
                        q0=old[seed,tag,0]['frames'][1][i]
                        av=Fraction(m['rgba'][3])
                        P=intersect([interval(w,Fraction(x)*av) for x,w in zip(m['converted'][:3],p)])
                        S=intersect([interval(w,Fraction(x)*av) for x,w in zip(m['rgba'][:3],q0)])
                        both=intersect([P,S])
                        intervalCounts['nonzeroAlpha']+=1;intervalCounts['p3Empty']+=P[0]>P[1];intervalCounts['sRGBEmpty']+=S[0]>S[1];intervalCounts['combinedEmpty']+=both[0]>both[1]
                if seed>=2:
                    for k in (0,4):
                        for channel in range(3):
                            ints=[tuple(v/Fraction(F.val(a[i][3])) for v in cell(a[i][channel])) for i in range(k,k+4)]
                            low,high=intersect(ints)
                            ac['alphaSweepChannels']+=1;ac['emptyStraightIntervals']+=low>high
    assert norm(cnt)==d['counts']
    assert dict(intervalCounts)==dict(nonzeroAlpha=28,p3Empty=7,sRGBEmpty=0,combinedEmpty=7)
    assert cnt['mode0']['historicalToOwnBitmap']==15 and cnt['mode0']['heldoutToOwnBitmap']==24
    assert all(c['frameAccumulationResiduals']==0 for c in alpha.values())
    assert alpha['0']['emptyStraightIntervals']==alpha['1']['emptyStraightIntervals']==2
    assert all(alpha[str(k)]['emptyStraightIntervals']==0 for k in (2,3,4,5))
    return dict(cases=48,runs=2,counts=cnt,intervalCounts=intervalCounts,alpha=alpha)
def run():
    r=dict(target='25F80 / Apple M2 / G14G',density=density(),p3=p3(),scope='Diagnostic conditional joins, not a fitted correction or automatic native producer. Historical residuals retained. New constant-alpha sweep and rejected candidates are separately retained negative evidence.')
    # Candidate files bind the actual investigated alternatives; they are not
    # evidence of a proven replacement. Their results and sources remain immutable.
    cand=load(E/'candidate-analysis.json');fv=load(E/'foreground-validation.json');cv=load(E/'coverage-analysis.json')
    assert fv['counts']['original']['words']==58880
    assert sum(v for k,v in fv['counts']['original'].items() if k!='words')==19
    assert all(sum(v for k,v in d.items() if k!='words')>6600 for n,d in fv['counts'].items() if n!='original')
    assert cv['cases']==112 and len(cv['rows'])==784 and len(cv['rank'])==96
    assert min(v['residuals'] for _,v in cv['rank'])==77
    assert len(cand['foreground'])==36
    r['negativeControls']=dict(foregroundWords=58880,constantCoverageCases=112,constantCoverageUniqueWords=3136,distanceCandidates=96,bestResiduals=77)
    r['inputs']={p.name:sha(p.read_bytes()) for p in sorted(E.iterdir()) if p.is_file() and p.name!='receipt.json'}
    sources=[*sorted(HERE.glob('*.py')),*sorted(HERE.glob('*.swift')),*sorted(HERE.glob('*.m')),ROOT/'native/spatial-frame-v1/Feedback.swift',ROOT/'native/spatial-frame-v1/feedback.py',ROOT/'native/spatial-frame-v1/density.py',ROOT/'native/foreground-v1/edge.py',ROOT/'native/background-v1/spatial.py',ROOT/'native/compositor-lineage-v1/blend.py',D.E/'receipt.json',D.E/'readbacks.json.gz',ROOT/'evidence/qualification/native-display-edr-v1/receipt.json']
    r['sources']={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in sources}
    if '--record' in sys.argv:(E/'receipt.json').write_text(json.dumps(r,sort_keys=True,indent=2)+'\n')
    else:assert load(E/'receipt.json')==norm(r)
    print(json.dumps({k:v for k,v in r.items() if k not in ('sources','inputs')},sort_keys=True))
if __name__=='__main__':run()
