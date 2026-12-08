"""Independent public owned-window model replay; no capture or private clock inference."""
import argparse,collections,gzip,hashlib,importlib.util,json,math,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
Q=ROOT/'evidence/qualification'
E=Q/'native-window-appearance-v2'
def mod(name,path):
    spec=importlib.util.spec_from_file_location(name,ROOT/path)
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
material=mod('material','native/material-v1/verify.py')
tint=mod('tint4','native/tint-v4/verify.py')
F=material.f32
def load(p):return json.loads(p.read_text())
def lines(p):return list(map(json.loads,gzip.open(p,'rt')))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def fword(x):return struct.pack('<f',x).hex()
def fnum(x):return struct.unpack('>f',bytes.fromhex(x))[0]
def clamp(w):return 1. if w<=1 else max(1,F(F(F(w*fnum('3f72a76f'))+fnum('3d55891a'))**fnum('4019999a')))
def graphs(r):
    return [x['inputs'] for l in r.get('graph',[]) for x in l['filters'] if x['type']=='glassBackground']
def graph(r):
    a,=graphs(r);return a
def rgbfill(a,k):
    v=a['input'+k+'ColorMatrixFillColor']
    if v is None:return [0,0,0,0]
    assert v['space']=='kCGColorSpaceExtendedSRGB'
    return v['components']
def rawmatrix(a,k):
    p='input'+k+'ColorMatrix'
    return [a[p+'White'],a[p+'Black'],a[p+'Saturation'],*rgbfill(a,k)]
def matrix(w,b,s,alpha=0,light=False):return [F(w),F(b),F(s),*([1,1,1] if light else [0,0,0]),F(alpha)]
def canonical(m):
    w,b,s,r,g,bl,a=m
    return [w,b,s,F(r*a),F(g*a),F(bl*a),a]
def matwords(m):return struct.pack('<7f',*canonical(m)).hex()
def halfrows(m):
    w,b,s,*fill=m
    a=tint.matrix(w,b,s,fill)
    return struct.pack('<12e',*(a[5*i+k] for i in range(3) for k in (0,1,2,4))).hex()
def parameters(style,scheme,active,d,q,branch,shadow_alpha):
    reg=style=='regular';compact=reg and d<=64;light=branch=='light'
    C=lambda x,a,b:min(b,max(a,x))
    if not reg:
        face=matrix(1.15,.075,1.06,0,True) if active else matrix(.95 if light else .8,.2 if light else .05,1,.1 if light else .05,True)
    elif not compact:
        face=matrix((1.03 if active else .95) if light else .6,.5 if light else .2,1,.4 if active else .35,light)
    elif active:
        b=C(F(q-F(.15)),F(.1),F(.85));w=C(F(q+.45),F(.45),F(1.03 if light else .9))
        alpha=C(F(.75-.5*q) if light else F(.25+F(q*5/14)),F(.25),F(.6 if light else .5))
        face=matrix(w,b,1,alpha,light)
    else:
        b=C(F(q-F(.2 if light else .1)),F(.1),F(.8))
        w=C(F(q+(.4 if light else .5)),F(.5),F(.97 if light else .9))
        alpha=F(C(.75-.5*q if light else .25+q*5/14,.25,.6 if light else .5))
        face=matrix(w,b,1,alpha,light)
    shadow_alpha=F(.1 if not reg else (shadow_alpha if compact else .12) if light else 0)
    shadow=matrix(.5 if reg and not light else 1,0,(1.8 if light else 1) if reg else 1.2,shadow_alpha)
    bleed=matrix(.5 if reg and not light else 1,(.9 if light else 0) if reg else .75,1 if reg and not light else 1.2)
    return face,shadow,bleed,not reg or light
def active_state(s):
    return s['scale']==2 and all(s[k] for k in ['active','frontmost','visible','occlusionVisible']) and s['key']==s['main']
def build():
    counts=collections.Counter();clamps=set();corpus=[];sources=set();fixtures=[];residual=[];frames=[];bindings=[]
    old=Q/'window-activation'
    for p in sorted((Q/'native-container').glob('*.jsonl.gz'))+sorted((Q/'native-window-state-v1').glob('*.jsonl.gz'))+sorted(E.glob('*.jsonl.gz')):
        sources.add(p)
        for r in lines(p):corpus.extend((p.name,a) for a in graphs(r))
    sources.add(old/'receipt.json')
    for run in load(old/'receipt.json')['runs']:
        for r in run['observations']:corpus.extend(('retained-window',a) for a in graphs(r))
    for source,a in corpus:
        w,c=a['inputFaceColorMatrixWhite'],a['inputClamp']
        assert fword(clamp(w))==fword(c),(source,w,c,clamp(w))
        clamps.add((w,c));counts['clampGraphs']+=1
        if w>1:counts['extendedClampGraphs']+=1
    # Retained actual observer targets; do not reverse-solve fresh face values.
    targets={}
    for rgb,name in [((1,0,0),'reduction-light_32_1_0_0.json'),((0,1,0),'reduction-light_64_0_1_0.json'),((0,0,1),'reduction-light_64_0_0_1.json')]:
        p=Q/'native-feedback-v1'/name;sources.add(p)
        obs=next(r for r in load(p)['trace']['rows'] if r['site']=='observer')
        targets[rgb]=struct.unpack('<f',bytes.fromhex(obs['word']))[0]
    # Existing foreground base matrices, independently observed in Pass 28.
    vmat={}
    for row in load(old/'receipt.json')['runs']:
        r=row['observations'][-1]
        v=[l for l in r['graph'] if l['class']=='CASDFLayer' and any(x['type']=='vibrantColorMatrix' for x in l['filters'])][-1]
        vmat.setdefault(r['scheme'],v['filters'][0]['inputs']['inputColorMatrix'])
    def case(name,r,active,q,branch,seq=None,template=None,fresh=False):
        a=graph(r);d=min(r['size']);style='clear' if r['clear'] else 'regular';scheme=r['state']['scheme'];compact=style=='regular' and d<=64
        sa=rgbfill(a,'Shadow')[3] if compact and branch=='light' else None
        face,shadow,bleed,darken=parameters(style,scheme,active,d,q,branch,sa)
        mism=[]
        for k,w in [('Face',face),('Shadow',shadow),('Bleed',bleed)]:
            if matwords(w)!=matwords(rawmatrix(a,k)):mism.append(k)
        if darken!=a['inputBleedDarkenBlend']:mism.append('bleedDarken')
        scalar=material.scalar(style,branch,'active' if active else 'inactive',d,d,2)
        for k,x in zip(material.FIELDS,scalar):
            if material.double(x)!=material.double(a['input'+k]):mism.append(k)
        v=[l for l in r['graph'] if l['class']=='CASDFLayer' and any(x['type']=='vibrantColorMatrix' for x in l['filters'])][-1]
        if v['filters'][0]['inputs']['inputColorMatrix']!=vmat[branch] or v['opacity']!=int(active):mism.append('vibrancy')
        explicit=None
        if mism:
            residual.append(dict(id=name,fields=mism))
            if seq is not None and mism==['Face'] and not active and branch=='dark' and q==.5:
                explicit=a['inputFaceColorMatrixBlack']
                face[1]=explicit
                assert matwords(face)==matwords(rawmatrix(a,'Face'))
                counts['explicitInactiveFaceFallbacks']+=1
            else:return
        # Expected values come from observed graph, not candidate output.
        rawshadow=rgbfill(a,'Shadow')[3]
        actual_shadow=rawmatrix(a,'Shadow')
        actual_shadow[-1]=F(rawshadow+a['inputSDRShadowOpacity'])
        f,b,s=rawmatrix(a,'Face'),rawmatrix(a,'Bleed'),actual_shadow
        row=dict(id=name,style=style,scheme=scheme,active=active,size=r['size'],dimension=d,branch=branch,q=q if compact else None,shadowAlpha=sa,
                 face=matwords(f),shadow=matwords(s),bleed=matwords(b),clamp=fword(a['inputClamp']),rawShadow=fword(rawshadow),darken=darken,vibrancy=v['filters'][0]['inputs']['inputColorMatrix'],scalar=[material.double(a['input'+k]) for k in material.FIELDS],rows=[halfrows(z) for z in (f,b,s)],requested=r['state']['main'],rgb=r.get('rgb'),freshMount=fresh,inactiveFaceBlack=explicit)
        if template is not None:
            raw=bytes.fromhex(template)
            assert [raw[i:i+24].hex() for i in [128,152,176]]==row['rows']
            assert raw[204:208].hex()==fword(s[-1])
            assert raw[248:250].hex()==struct.pack('<e',F(F(a['inputClamp'])**F(1/F(2.2)))).hex()
            assert raw[232:236]==struct.pack('<2e',1 if darken else -1,0 if darken else 1)
            row['capture']=template;bindings.append(row);counts['retainedAppearanceWords']+=40
        else:
            fixtures.append(row);counts['exactGraphRows']+=1;counts['scalarWords']+=37;counts['booleanFields']+=2;counts['vibrancyWords']+=20;counts['appearanceMatrixWords']+=21
            if seq is not None:frames.append(dict(row,sequence=seq))
    for p in sorted(E.glob('*.jsonl.gz')):
        r=lines(p);assert r[0]['device']=='Apple M2' and '25F80' in r[0]['build'] and r[-1]['kind']=='done'
        samples=[x for x in r if x.get('kind')=='sample'];counts['freshRuns']+=1;counts['freshSamples']+=len(samples)
        assert all(active_state(x['state']) for x in samples)
        counts['noLayerAnimationKeys']+=sum(not any(l['animations'] for l in x['graph']) for x in samples)
        if p.name.startswith('remount'):
            for x in samples:
                if x['phase']!='repeat':continue
                counts['remountControls']+=1
                a=graph(x);d=min(x['size']);style='clear' if x['clear'] else 'regular';scheme=x['state']['scheme']
                rgb=tuple(x['rgb']);q=rgb[0] if len(set(rgb))==1 else targets.get(rgb)
                compact=style=='regular' and d<=64
                if compact and q is None:
                    counts['unjoinedColorTargets']+=1;continue
                branch=('light' if q >= (7/32 if scheme=='light' else 29/32) else 'dark') if compact else scheme
                n=len(fixtures);case(p.stem+':'+x['id'],x,True,q,branch,fresh=compact)
                if len(fixtures)>n:counts['remountQualified']+=1
        else:
            # Public activation action has explicit old graph immediately and
            # changed graph at early/settled checkpoints. Not solver samples.
            for x in samples:
                if not x['id'].startswith(('inactive-','return-')):continue
                active=(not x['state']['main']) if x['phase']=='immediate' else x['state']['main']
                scheme=x['state']['scheme'];counts['activationSamples']+=1
                assert bool(graph(x)['inputOuterRefractionAmount'])==active
                case(p.stem+':'+x['id']+':'+x['phase'],x,active,.5,scheme,p.stem+':'+str(x['clear']))
    sources.add(old/'bindings.json')
    for r in load(old/'bindings.json')['runs']:
        o=r['observation'];scheme=r['scheme'];style=r['style']
        # The central dark binding was observed at zero backdrop target;
        # the light central uses .5, as independently established in Pass 28.
        x=dict(o,clear=style=='clear',state={'scheme':scheme,'main':r['active']})
        n=len(bindings);case('central:'+style+':'+scheme+':'+str(r['active']),x,r['active'],0 if scheme=='dark' else .5,scheme,template=r['central']['hex'])
        assert len(bindings)==n+1,(style,scheme,r['active'],residual[-1:])
    counts['distinctClampPairs']=len(clamps);counts['distinctClampWords']=len({c for w,c in clamps})
    counts['residualCases']=len(residual);counts['activationQualified']=len(frames)-counts['explicitInactiveFaceFallbacks'];counts['activationWithExplicitFallback']=len(frames)
    # preserve every source and explicit counterexample.
    sources.update(E.glob('*.swift'));sources.update(E.glob('*.plist'))
    sources.update([ROOT/'native/material-v1/verify.py',ROOT/'native/tint-v4/verify.py',ROOT/'native/tint-v2/verify.py'])
    report=dict(schema=1,target='25F80 / Apple M2 / G14G',sourceCommit='b7aa3b572a26ccfc8ee2f1e6e1d71c95115e67cd',counts=dict(counts),residuals=residual,sourceSHA256={str(p.relative_to(ROOT)):sha(p) for p in sorted(sources)},
      scope='Owned public model fields; resolved quantized target/branch and light shadow alpha; retained central binding lane check. No private fractional capture, animation family, source footprint, original draw or automatic light shadow selection.')
    fixture=dict(clamps=sorted(clamps),rows=fixtures,bindings=bindings,frames=frames)
    return report,fixture
def tsv(f):
    rows=[]
    for r in f['rows']+f['bindings']:
        rows.append('\t'.join(map(str,[r['id'],r['style'],r['scheme'],int(r['active']),r['dimension'],r['branch'],r['q'] if r['q'] is not None else '-',r['shadowAlpha'] if r['shadowAlpha'] is not None else '-',r['face'],r['shadow'],r['bleed'],r['clamp'],r['rawShadow'],int(r['darken']),r['vibrancy'],*r['scalar'],*r['rows'],r.get('capture','-'),int(r['freshMount']),r['inactiveFaceBlack'] if r['inactiveFaceBlack'] is not None else '-',r['size'][0],r['size'][1],','.join(map(str,r['rgb'])) if r['rgb'] is not None else '-',int(r['requested'])])))
    return '\n'.join(rows)+'\n'
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--write',action='store_true');a=ap.parse_args()
    report,fixture=build()
    files={'receipt.json':json.dumps(report,indent=2)+'\n','fixtures.json':json.dumps(fixture,separators=(',',':'))+'\n','graph.tsv':tsv(fixture),'clamps.tsv':''.join(f'{fword(w)}\t{fword(c)}\n' for w,c in fixture['clamps'])}
    for name,text in files.items():
        p=E/name
        if a.write:p.write_text(text)
        else:assert p.read_text()==text,name
    print(json.dumps(report['counts'],sort_keys=True));print('Preserved residuals:',report['residuals'])
if __name__=='__main__':main()
