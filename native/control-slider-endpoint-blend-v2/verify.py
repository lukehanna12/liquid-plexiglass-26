"""Verify the continuous endpoint candidate against owned model geometry."""
import gzip, hashlib, json, math, re, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-slider-endpoint-blend-v2'
H=ROOT/'evidence/qualification/control-constituents-v1/owned-graphs.json.gz'
def req(x,m):
    if not x:raise ValueError(m)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def replay(rows,held):
    count=old=exact=0;misses=[];tsv=[]
    for key,rs in rows.items():
        if not held and not key.startswith(('graph','ramp')):continue
        if held:
            req(len(rs)==69 and rs[0]['kind']=='header' and rs[-1]['kind']=='done','complete independent sweep')
            req(rs[0]['scale']==2 and rs[0]['device']=='Apple M2' and '25F80' in rs[0]['os'],'target')
        for r in rs[1:-1]:
            v,w=r['value'],r['width'];R={'mini':16,'small':18,'regular':20,'large':24}[r['size']]
            a=min(1,50*v,50*(1-v));F=(1-a)*w*v+a*((w-R)*v+R/2)
            c=lambda x:max(0,min(1,x)); legacy=(w-R)*v+R/2*(c(50.75*v)+c(1-50.75*(1-v)))
            rnd=lambda x:math.floor(x*2+.5)/2
            q=lambda x:w-rnd(w-x) if r['rtl'] else rnd(x)
            layers=[x for x in r['graph'] if re.match(r'^0/1/0/0/\d+$',x['path']) and x['background'].get('components')]
            req(layers[0]['bounds'][0]==w,'track width')
            native=layers[1]['bounds'][0] if len(layers)>1 else 0
            req(all(x['bounds'][0]==native for x in layers[1:]),'fill constituent widths')
            if held:
                req(not any(r['status'][k] for k in ('active','key','visible')),'hidden')
                req(all(x['frame'][0]==(w-native if r['rtl'] else 0) for x in layers[1:]),'fill constituent origin')
            p=q(F);count+=1;old+=q(legacy)==native;exact+=p==native
            if p!=native:misses.append([key,r['size'],w,v,p,native])
            if held:tsv.append('\t'.join(map(str,[r['size'],w,int(r['dark']),int(r['rtl']),int(r['enabled']),v,native,p])))
    return dict(cases=count,legacyExact=old,blendExact=exact,residuals=misses),tsv
def active_replay(folder):
    rows=json.loads(gzip.decompress((E/(folder+'.json.gz')).read_bytes()))
    req(len(rows)==(8 if folder=='held-slider' else 4),'active coverage')
    count=old=exact=0;tsv=[]
    for key,rs in rows.items():
        h=rs[0];w=h['width'];i=h['sizeIndex'];R=[16,18,20,24][i]
        req(h['scale']==2 and h['device']=='Apple M2' and '25F80' in h['os'],'active target')
        req(rs[-1]['samples']==len(rs)-2==(135 if folder=='held-slider' else 252),'active completion')
        req(all(r['active'] and r['key'] and r['accepted'] for r in rs[1:-1]),'owned active delivery')
        for r in rs[1:-1]:
            if folder=='held-slider' and (not r['stage'].startswith('move-') or r['elapsed']<.12):continue
            v=r['native'];a=min(1,50*v,50*(1-v));F=(1-a)*w*v+a*((w-R)*v+R/2)
            c=lambda x:max(0,min(1,x));legacy=(w-R)*v+R/2*(c(50.75*v)+c(1-50.75*(1-v)))
            rnd=lambda x:math.floor(x*2+.5)/2
            q=lambda x:w-rnd(w-x) if h['rtl'] else rnd(x)
            layers=[l for l in r['graph'] if l['path'].count('/')==2 and l['path'].startswith('0/0/') and l['class']=='CALayer' and l['model']['background'] is not None]
            native=layers[1]['model']['bounds'][2] if len(layers)>1 else 0
            req(all(l['presentation'] is not None and l['presentation']['bounds']==l['model']['bounds'] for l in layers),'model/presentation join')
            req(all(l['model']['bounds'][2]==native for l in layers[1:]),'active constituent widths')
            req(all(l['model']['position'][0]==(w-native if h['rtl'] else 0) for l in layers[1:]),'active origin')
            if folder=='held-slider':req(len(layers)==(6 if native else 1),'held pressed constituents')
            count+=1;old+=q(legacy)==native;exact+=q(F)==native
            tsv.append('\t'.join(map(str,[folder,i,w,int(h['dark']),int(h['rtl']),r['stage'],r['elapsed'],v,native])))
    expected=(200,192,200) if folder=='held-slider' else (1008,882,1008)
    req((count,old,exact)==expected,'active endpoint projection')
    return dict(cases=count,legacyExact=old,blendExact=exact),tsv

def main():
    hist=json.loads(gzip.decompress(H.read_bytes()));held=json.loads(gzip.decompress((E/'heldout-graphs.json.gz').read_bytes()))
    req(len(held)==16,'holdout coverage')
    a,_=replay(hist,False);b,tsv=replay(held,True)
    req((a['cases'],a['legacyExact'],a['blendExact'])==(568,560,568),'historical reproduction')
    req((b['cases'],b['legacyExact'],b['blendExact'])==(1072,1009,1071),'heldout reproduction')
    req(b['residuals']==[['size3-width86.5-ltr-dark-enabled','large',86.5,.98,73.5,73]],'adverse tie')
    req((E/'heldout.tsv').read_text()=='size\twidth\tdark\trtl\tenabled\tvalue\tnativeWidth\tprojectedWidth\n'+'\n'.join(tsv)+'\n','portable rows')
    c,tsv1=active_replay('held-slider');d,tsv2=active_replay('phase-slider')
    req((E/'active.tsv').read_text()=='kind\tsize\twidth\tdark\trtl\tstage\telapsed\tvalue\tnativeWidth\n'+'\n'.join(tsv1+tsv2)+'\n','active portable rows')
    physical=json.loads((E/'physical-gpu.json').read_text())
    req(physical['native'] and physical['adapter']==dict(vendor='apple',architecture='metal-3',isFallbackAdapter=False),'physical adapter')
    req((physical['frames'],physical['channels'],physical['precisionRejections'],physical['autoFrames'])==(96,384,32,32),'physical endpoint coverage')
    req(physical['maxAbsoluteError']<=2e-4 and physical['autoMaxAbsoluteError']==0,'physical endpoint parity and fallback')
    expected={'web/native-controls.mjs','web/native-appearance.mjs','web/control-gpu.mjs','web/air-optics.mjs','native/control-slider-endpoint-blend-v2/gpu.mjs'}
    req(set(physical['sourceSHA256'])==expected,'physical source coverage')
    for name,digest in physical['sourceSHA256'].items():
        archived={'web/native-controls.mjs':'benchmarks/baselines/control-frontier-successor/web-native-controls.mjs.reviewed','web/control-gpu.mjs':'benchmarks/baselines/turnkey-fidelity-successor/web-control-gpu.mjs.reviewed'}.get(name,name)
        if name=='web/air-optics.mjs':archived='benchmarks/baselines/control-lift-portal-v1-successor/web-air-optics.mjs.prior'
        req(sha(ROOT/archived)==digest,'physical source '+name)
    paths=[H,*sorted(p for p in E.iterdir() if p.name!='receipt.json'),Path(__file__).resolve()]
    receipt=dict(historical=a,holdout=b,heldDrag=c,pressRelease=d,sourceHashes={str(p.relative_to(ROOT)):sha(ROOT/'benchmarks/baselines/control-lift-portal-optimization/native-control-slider-endpoint-blend-v2-verify.py.prior') if p==Path(__file__).resolve() else sha(p) for p in paths})
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,indent=2,sort_keys=True)+'\n')
    else:req(json.loads(p.read_text())==receipt,'receipt drift')
    print(a,b,c,d)
if __name__=='__main__':main()
