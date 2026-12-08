"""Replay owned 2x window feedback and activation observations, without inferring a clock."""
import argparse, collections, gzip, hashlib, importlib.util, json, struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-window-appearance-v3'
def load(name,path):
    s=importlib.util.spec_from_file_location(name,ROOT/path)
    m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
v=load('window_v2','native/window-appearance-v2/verify.py')
m=load('material_vector','native/verify-native-material-vector-v2.py')
spring=load('spring','native/verify-native-spring-batch.py')
F=v.F;word=v.fword
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def lines(p):return list(map(json.loads,gzip.open(p,'rt')))
def graph(r):return v.graph(r)
def descriptor(r):return struct.unpack('<8f',bytes.fromhex(r['word'])[:32])
def observer(r):
    raw=int(r['word'],16)
    assert raw>>32==0
    return struct.unpack('<f',struct.pack('<I',raw))[0]
def black(q):return max(F(.1),min(F(.8),F(q-F(F(.15)-F(.05)))))
def oldblack(q):return max(F(.1),min(F(.8),F(q-F(.1))))
def face(r,a):return [a['inputFaceColorMatrixBlack'],a['inputFaceColorMatrixWhite'],v.rgbfill(a,'Face')[3]]
def build():
    counts=collections.Counter();res=[];trace_summary=[];targets=collections.defaultdict(set);fixture=[]
    full=[]; old=v.load(v.E/"fixtures.json"); vmat=next(r["vibrancy"] for r in old["rows"] if r["branch"]=="dark")
    for p in sorted(E.glob('trace-attach*.jsonl.gz')):
        name=p.name.removesuffix('.jsonl.gz')
        log=E/(name+'.log.gz')
        d=json.loads(next(l.split(' ',1)[1] for l in gzip.open(log,'rt') if l.startswith('PASS28C_TRACE ')))
        assert d['complete'] and not d['errors']
        assert d['swiftUUID']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
        assert d['designUUID']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
        raw=lines(p);assert raw[-1]['kind']=='done'
        samples=[r for r in raw if r['kind']=='sample']
        assert all(v.active_state(r['state']) for r in samples)
        assert all('firstResponderClass' in r['state'] for r in samples)
        byindex={i:[r for r in samples if r['index']==i] for i in range(4)}
        assert all(len(rr)==9 for rr in byindex.values())
        scheme=raw[0]['state']['scheme'];base=float(scheme=='light')
        assert raw[0]['device']=='Apple M2' and '25F80' in raw[0]['build']
        counts['traceRuns']+=1;counts['traceGraphSamples']+=len(samples)
        rows=d['rows'];phase=0;obs={};lastspring=None;summary=collections.Counter()
        for r in rows:
            site=r['site'];assert site=='marker' or r['phase']==phase
            if site=='marker':
                phase=r['phase'];lastspring=None
            elif site=='observer':
                assert phase not in obs
                q=observer(r);assert 0<=q<=1 and q*32==int(q*32)
                obs[phase]=q;summary['observer']+=1
                if phase!=0:
                    assert phase%10==1
                    targets[tuple(byindex[phase//10][0]['rgb'])].add(q)
                    summary['mountedObserver']+=1
            elif site=='spring':
                summary['spring']+=1
                assert struct.unpack('<3d',bytes.fromhex(r['params']))==(.5,1.,0.)
                assert len(r['residuals'])==1
                o=r['residuals'][0];a,b,z=map(m.snapshot,(o['lhs'],o['rhs'],o['out']))
                assert m.serialize(m.combine(a,b,True))==m.serialize(z)
                summary['exactVectorSubtract']+=1
                if phase in obs and not any(any(s[1]) or s[2] or s[3] for s in (a,b,z)):
                    q=obs[phase]
                    assert a[0]==F(q-base)
                    state,finished=spring.advance(spring.zero(1),[a[0]],.5,1.,0.,m.D(r['time']),'float')
                    if word(state[0][0])==word(b[0]):
                        summary['exactScalarPosition']+=1
                        lastspring=(q if finished else F(base+b[0]),finished)
                    else:
                        res.append({'id':name,'phase':phase,'site':'spring-position','time':r['time']})
                else:
                    summary['unjoinedSpring']+=1
            elif site=='descriptor':
                summary['descriptors']+=1
                if phase%10 in (2,3) and phase//10<4:
                    rr=byindex[phase//10];rgraph=next(x for x in rr if x['phase']==('inactive-late' if phase%10==2 else 'return-late'))
                    a=graph(rgraph)
                    actual=descriptor(r)
                    expected=face(rgraph,a)
                    assert [word(x) for x in actual[1:3]+(actual[7],)]==list(map(word,expected))
                    summary['activationDescriptorGraphJoins']+=1
                    if phase%10==2 and (phase//10*10+1) in obs and not a['inputBleedDarkenBlend']:
                        q=obs[phase//10*10+1]
                        summary['inactiveDarkObserverBlack']+=1
                        if word(black(q))!=word(actual[1]):res.append({'id':name,'phase':phase,'site':'inactive-dark-black'})
                        elif q==.5:summary['inactiveHalfExact']+=1
                lastspring=None
            else:raise AssertionError(site)
        assert phase==99
        trace_summary.append({'id':name,'scheme':scheme,'held':raw[0]['held'],'counts':dict(summary)})
        counts.update(summary)
    assert targets=={(.5,.5,.5):{.5},(.125,.375,.875):{.375},(.875,.375,.125):{.5},(0.,0.,1.):{.0625}}
    for p in sorted(E.glob('*.jsonl.gz')):
        if p.name.startswith('trace-'):continue
        rows=lines(p);assert rows[-1]['kind']=='done'
        assert rows[0]['device']=='Apple M2' and '25F80' in rows[0]['build']
        samples=[r for r in rows if r['kind']=='sample']
        assert len(samples)==81 and all(v.active_state(r['state']) for r in samples)
        assert all('firstResponderClass' in r['state'] for r in samples)
        counts['publicRuns']+=1;counts['publicGraphSamples']+=len(samples)
        for r in samples:
            if r['phase'] not in ('mount-repeat','inactive-late','return-late'):continue
            a=graph(r);rgb=tuple(r['rgb'])
            q=rgb[0] if len(set(rgb))==1 else next(iter(targets[rgb]))
            scheme=r['state']['scheme'];active=r['state']['main']
            branch='light' if q>=(7/32 if scheme=='light' else 29/32) else 'dark'
            d=min(r['size'])
            f,sh,b,dark=v.parameters('regular',scheme,active,d,q,branch,v.rgbfill(a,'Shadow')[3])
            if not active and branch=='dark':
                counts['publicInactiveDarkBlack']+=1
                counts['oldBlackResiduals']+=word(oldblack(q))!=word(a['inputFaceColorMatrixBlack'])
                counts['candidateBlackResiduals']+=word(black(q))!=word(a['inputFaceColorMatrixBlack'])
                f[1]=black(q)
                counts['oldAlphaResiduals']+=word(f[6])!=word(v.rgbfill(a,'Face')[3])
                f[6]=max(F(.25),min(F(.5),F(.25+F(q*5/14))))
                counts['candidateAlphaResiduals']+=word(f[6])!=word(v.rgbfill(a,'Face')[3])
                if q==.5:
                    assert word(f[1])==word(a['inputFaceColorMatrixBlack'])
                    counts['publicInactiveHalfExact']+=1
                    fixture.append([p.name+':'+r['id'],scheme,d,q,word(a['inputFaceColorMatrixBlack'])])
            mismatch=[k for k,x in [('Face',f),('Shadow',sh),('Bleed',b)] if v.matwords(x)!=v.matwords(v.rawmatrix(a,k))]
            if mismatch:res.append({'id':p.name+':'+r['id']+':'+r['phase'],'fields':mismatch})
            else:
                counts['publicExactMatrices']+=1
                if branch=='dark':
                    scalar=v.material.scalar('regular','dark','active' if active else 'inactive',d,d,2)
                    vv=[l for l in r['graph'] if l['class']=='CASDFLayer' and any(x['type']=='vibrantColorMatrix' for x in l['filters'])][-1]
                    assert all(v.material.double(x)==v.material.double(a['input'+k]) for k,x in zip(v.material.FIELDS,scalar))
                    assert vv['filters'][0]['inputs']['inputColorMatrix']==vmat and vv['opacity']==int(active)
                    assert a['inputBleedDarkenBlend']==dark and word(v.clamp(f[0]))==word(a['inputClamp'])
                    actual_shadow=v.rawmatrix(a,'Shadow');raw_shadow=actual_shadow[-1]
                    actual_shadow[-1]=F(raw_shadow+a['inputSDRShadowOpacity'])
                    actual_face=v.rawmatrix(a,'Face');actual_bleed=v.rawmatrix(a,'Bleed')
                    full.append(dict(id=p.name+':'+r['id']+':'+r['phase'],style='regular',scheme=scheme,active=active,size=r['size'],dimension=d,branch=branch,q=q,shadowAlpha=None,face=v.matwords(actual_face),shadow=v.matwords(actual_shadow),bleed=v.matwords(actual_bleed),clamp=word(a['inputClamp']),rawShadow=word(raw_shadow),darken=dark,vibrancy=vmat,scalar=[v.material.double(a['input'+k]) for k in v.material.FIELDS],rows=[v.halfrows(z) for z in (actual_face,actual_bleed,actual_shadow)],requested=active,rgb=r['rgb'],freshMount=False,inactiveFaceBlack=None,sequence=p.name+':'+r['id']))
                    counts['fullActiveGraphJoins' if active else 'fullInactiveGraphJoins']+=1
            counts['publicSettledCandidates']+=1
    # Independent trace targets on equivalent original source interventions
    # now permit the four previously excluded historical mixed controls.
    historical=[]
    for p in sorted(v.E.glob('remount*.jsonl.gz')):
        for r in lines(p):
            if r.get('phase')!='repeat' or r['id'] not in ('h-mixed-a','h-mixed-b','d-blue'):continue
            a=graph(r);q=next(iter(targets[tuple(r['rgb'])]))
            scheme=r['state']['scheme'];branch='light' if q>=(7/32 if scheme=='light' else 29/32) else 'dark'
            dim=min(r['size'])
            f,sh,b,dark=v.parameters('regular',scheme,True,dim,q,branch,v.rgbfill(a,'Shadow')[3])
            fields=[k for k,x in [('Face',f),('Shadow',sh),('Bleed',b)] if v.matwords(x)!=v.matwords(v.rawmatrix(a,k))]
            scalars=v.material.scalar('regular',branch,'active',dim,dim,2)
            fields += [k for k,x in zip(v.material.FIELDS,scalars) if v.material.double(x)!=v.material.double(a['input'+k])]
            expected_vibrancy=next(x['vibrancy'] for x in old['rows'] if x['branch']==branch)
            vv=[l for l in r['graph'] if l['class']=='CASDFLayer' and any(x['type']=='vibrantColorMatrix' for x in l['filters'])][-1]
            if vv['filters'][0]['inputs']['inputColorMatrix']!=expected_vibrancy or vv['opacity']!=1:fields.append('vibrancy')
            if a['inputBleedDarkenBlend']!=dark:fields.append('bleedDarken')
            historical.append({'id':p.name+':'+r['id'],'q':q,'branch':branch,'explicitShadowAlpha':branch=='light','fields':fields})
            if r['id'].startswith('h-mixed'):
                assert not fields
                counts['historicalMixedTargetJoins']+=1
    assert counts['historicalMixedTargetJoins']==4
    # Missing observer on the light discovery blue trial is not inferred.
    # Its phase-31 graph is retained as a negative control.
    # Historical six exact fallback values remain in the immutable v2 receipt.
    old=v.load(v.E/'fixtures.json')
    for r in old['rows']:
        if r['inactiveFaceBlack'] is not None:
            assert r['q']==.5 and not r['active'] and r['branch']=='dark'
            assert word(black(.5))==word(r['inactiveFaceBlack'])
            counts['retainedInactiveHalfExact']+=1
            fixture.append([r['id'],r['scheme'],r['dimension'],r['q'],word(r['inactiveFaceBlack'])])
    assert counts['retainedInactiveHalfExact']==6 and counts['publicInactiveHalfExact']>0 and counts['inactiveHalfExact']>0
    assert counts['publicGraphSamples']==324 and counts['traceGraphSamples']==144
    assert counts['publicRuns']==counts['traceRuns']==4
    source_paths=[p for p in E.iterdir() if p.name not in ('receipt.json','inactive-half.tsv','graph.tsv','fixtures.json','physical-gpu.json')]
    source_paths += list(v.E.glob('remount*.jsonl.gz'))
    source_paths += [ROOT/'native/window-appearance-v2/verify.py',ROOT/'native/verify-native-material-vector-v2.py',ROOT/'native/verify-native-spring-batch.py',ROOT/'evidence/qualification/native-window-appearance-v2/fixtures.json']
    report={'schema':1,'target':'25F80 / Apple M2 / G14G','sourceCommit':'bcb577559fd0d7ef9ac56cd112ce4d2384577b8b','counts':dict(counts),'observerTargets':[{'rgb':list(k),'target':next(iter(z))} for k,z in sorted(targets.items())],'traces':trace_summary,'historicalRemountReplay':historical,'residuals':res,'sourceSHA256':{str(p.relative_to(ROOT)):sha(p) for p in sorted(source_paths)},'scope':'Resolved compact settled activation; observer target and spring subtraction joins in owned processes; no native activation solver or source footprint. Public checkpoint phase is not solver time. Historical residuals and failed launch retained.'}
    return report,full,''.join('\t'.join(map(str,r))+'\n' for r in fixture)
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--write',action='store_true');a=ap.parse_args()
    report,full,tsv=build()
    for n,s in [('receipt.json',json.dumps(report,indent=2)+'\n'),('inactive-half.tsv',tsv),('graph.tsv',v.tsv({'rows':full,'bindings':[]})),('fixtures.json',json.dumps({'rows':full,'bindings':[],'frames':full},separators=(',',':'))+'\n')]:
        p=E/n
        if a.write:p.write_text(s)
        else:assert p.read_text()==s,n
    if not a.write:
        physical=json.loads((E/'physical-gpu.json').read_text())
        assert physical['native'] and physical['adapter']['vendor']=='apple' and not physical['adapter']['isFallbackAdapter']
        assert physical['frames']==118 and physical['channels']==9440 and physical['changedFrames']==78
        assert physical['maxAbsoluteError']<=2e-4
        for name,h in physical['sourceSHA256'].items():m.verify_source(name,h)
    print(json.dumps(report['counts'],sort_keys=True))
    print('Residuals:',report['residuals'])
if __name__=='__main__':main()
