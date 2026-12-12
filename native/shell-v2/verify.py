"""Replay public geometry and bounded independent producers; no native compositor claim."""
import argparse, hashlib, json, math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-shell-v2'
def load(n):return json.loads((E/n).read_text())
def dump(x):return json.dumps(x,indent=2,sort_keys=True)+'\n'
def put(n,s,generate):
    p=E/n
    if generate:p.write_text(s)
    else:assert p.read_text()==s,n
def walk(n):
    yield n
    for c in n.get('children',[]):yield from walk(c)
def snap(x):return math.floor(x+.5)
def dock(s):
    n=len(s['items']); sep=[i for i,x in enumerate(s['items']) if x['subrole']=='AXSeparatorDockItem']
    assert len(sep)==2 and 39<=n<=50
    t=1722/(n-.55*len(sep)+2);h=t+12;p=snap(t-9)
    r=[p,snap(1097-h),1710-2*p,snap(h)]
    x=t-6;err=0
    for i,a in enumerate(s['items']):
        w=t*(.45 if i in sep else 1)
        err=max(err,*[abs(v-u) for v,u in zip([x,1097-h,w,h],a['rect'])]);x+=w
    return r,sep,err
def main():
    a=argparse.ArgumentParser();a.add_argument('--generate',action='store_true');g=a.parse_args().generate
    cases=[];dockrows=[];notrows=[];approws=[];widgetrows=[];maxerr=0;counts=[];transient=0;samples=0
    for name in ['dock-count','dock-heldout','dock-temporal']:
        d=load(name+'.json');assert d['target']=='25F80 arm64' and d['trusted'] and d['screen']==[0,0,1710,1107] and d['scale']==2
        assert d['settingsBefore']==d['settingsAfter'] and d['settingsBefore']['tilesize']==46 and not d['settingsBefore']['magnification']
        assert d['initial']==d['restored']
        for f in d['frames']:
            s=f['first'];n=len(s['items']);assert s==f['second'] and n==39+f['ownedCount']==39+f['miniaturizedCount']
            r,sep,e=dock(s);assert r==s['rect'] and e<=2*2**-13
            maxerr=max(maxerr,e);counts.append(n)
            dockrows.append([n,*sep,*r,*[v for x in s['items'] for v in x['rect']]])
            cases.append(['dock',n,*sep])
            for q in f.get('samples',[]):
                samples+=1;assert q['end']>=q['start']
                z=q['snapshot']
                if z['available']:
                    try:pr,_,_=dock(z);transient+=int(pr!=z['rect'])
                    except AssertionError:transient+=1
                else:transient+=1
    assert len(counts)==21 and min(counts)==39 and max(counts)==50 and samples==60 and transient>0
    metrics=load('notification-metrics.json');assert len(metrics)==29
    obs=0;absent=0;settled=0;excluded=0;residuals=[];maxwidth=0;life=[];phases=[0]*5;sequence=[]
    for m in metrics:
        c=load('notification-'+m['partition']+'.json')['cases'][m['index']]
        assert c['status']==0 and c['ambiguous']==0
        t=m['metrics']['titleLines'];b=m['metrics']['bodyLines'];k=m['metrics']['bodyPrefixHardBreaks']
        th=31.5 if t>2 else 16*t;bh=63.5 if b>4 else 16*b
        h=25+th+bh+(.5 if b>4 and k==4 else 0)
        admitted=k in [0,4] and (k==0 or b>4)
        assert admitted==m['admitted'] and h==m['unguardedPrediction']
        r=c['settledTree']['rect'];assert r[1:]==[50,344,m['height']]
        ch=c['settledTree']['children'];assert len(ch)==2 and all(z['role']=='AXStaticText' for z in ch)
        assert ch[0]['rect'][1]==62 and ch[1]['rect'][1]==62+ch[0]['rect'][3]
        assert ch[0]['rect'][3]==th and ch[1]['rect'][3]==bh
        if admitted:
            assert h==r[3];cases.append(['notification',t,b,k])
        else:excluded+=1;residuals.append(h-r[3])
        notrows.append([t,b,k,int(admitted),r[3],th,bh])
        phase=0
        frames=c['frames'];assert all(x['elapsed']<=y['elapsed'] for x,y in zip(frames,frames[1:]))
        for f in frames:
            if 'rect' in f:
                obs+=1;q=f['rect'];maxwidth=max(maxwidth,abs(q[2]-344))
                assert q[1]==50 and abs(q[2]-344)<=2**-40 and q[3]==r[3]
                settled+=int(q[0]==1350)
            else:assert f['candidateCount']==0;absent+=1
            if admitted:
                q=f.get('rect');prior=phase
                if q is None:phase=0 if phase==0 else 4
                else:
                    assert phase!=4
                    phase=2 if q[0]==1350 else 3 if phase in (2,3) else 1
                phases[phase]+=1
                life.append([t,b,k,prior,phase,int(q is not None),*(q if q else [0,0,0,0])])
                if m['partition']=='discovery' and m['index']==0 and phase in (1,2,3,4) and phase not in [x[4] for x in sequence]:sequence.append([t,b,k,prior,phase,int(q is not None),*(q if q else [0,0,0,0])])
        assert any(f.get('rect')==[1350,50,344,r[3]] for f in frames)
    assert excluded==5 and len(metrics)-excluded==24
    app=load('apps-state.json');assert app['trusted'] and app['previousApplicationRestored']
    assert [a['status'] for a in app['actions']]==[0,-25202,-25206]
    for i,f in enumerate(app['frames']):
        nodes=list(walk(f['tree']));px,py=207,314
        g=next(x for x in nodes if x['role']=='AXScrollArea' and x['rect'][2]==844)
        viewport=[g['rect'][0]-px,g['rect'][1]-py,*g['rect'][2:]]
        assert viewport==[0,102 if i==0 else 57,844,475 if i==0 else 520]
        assert any(x['role']=='AXScrollArea' and x['rect'][3]==24 for x in nodes)==(i==0)
        sections=[x for x in nodes if x['role']=='AXList' and any(c['role']=='AXCell' for c in x['children'])]
        n=[sum(c['role']=='AXCell' for c in x['children']) for x in sections];assert n==([7,28] if i==0 else [16])
        actual=[];y=113 if i==0 else 68
        for s,count in zip(sections,n):
            for j,c in enumerate(c for c in s['children'] if c['role']=='AXCell'):
                r=[c['rect'][0]-px,c['rect'][1]-py,*c['rect'][2:]]
                assert r==[20+snap((j%7)*804/7*2)/2,y+(j//7)*102,115,92];actual+=r
            y+=92+((count-1)//7)*102+25
        ext=next(x['rect'][3] for x in g['children'] if x['role']=='AXList');assert ext==[2994,520][i]
        approws.append([i,ext,*viewport,*actual]);cases.append(['apps',i,ext])
    widgets=load('widget-geometry.json');assert widgets==load('widget-geometry-repeat.json') and widgets['hostCount']==4 and len(widgets['onScreen'])==3
    for w in widgets['all']:
        r=w['rect'];assert r[2:]==[180,180] and w['host']=='com.apple.notificationcenterui'
        widgetrows.append([*r,int(w['onscreen'])]);cases.append(['widget',*r,int(w['onscreen'])])
    clock=load('clock-state.json')['rows'];typ=load('clock-typography.json')['rows'];assert len(clock)==30
    for i in range(0,30,10):
        assert [r['state'] for r in clock[i:i+5]]==[r['state'] for r in clock[i+5:i+10]]
        assert clock[i]['state']==clock[i+4]['state']
    errs={}
    for r in typ:
        if r['declaredSize'] not in (63,96):continue
        c=next(x for x in clock if all(x[k]==r[k] for k in ['declaredSize','width','hour24','syntheticEpoch']))
        key=f"{r['declaredSize']}-{r['tabular']}";errs[key]=max(errs.get(key,0),abs(r['advance']-c['state']['fitting'][0]))
    assert all(v>0 for v in errs.values())
    def rows(name,r):put(name,''.join(' '.join(map(str,x))+'\n' for x in r),g)
    assert len(sequence)==4 and all(phases[i]>0 for i in (1,2,3,4))
    rows('notification-observations.txt',life)
    for x in sequence:cases.append(['observation',*x])
    rows('dock-rows.txt',dockrows);rows('notification-rows.txt',notrows);rows('apps-rows.txt',approws);rows('widget-rows.txt',widgetrows);rows('frame-inputs.txt',cases)
    paths=[p for p in sorted(E.iterdir()) if p.suffix in ('.swift','.m','.json','.txt') and p.name not in ('receipt.json','physical-gpu.json','projected-render.txt')]
    paths+=[ROOT/'docs/native/notification-metrics.swift',Path(__file__).resolve()]
    summary={'schema':1,'target':'25F80 / Apple M2 / G14G','scope':'Bounded public shell geometry and owned clock checkpoints; no private scheduler or native compositor lineage.','dock':{'settledPairs':len(counts),'itemsCompared':sum(counts),'componentComparisons':4*sum(counts),'exactListBounds':len(counts),'maxItemResidual':maxerr,'counts':counts,'temporalSamples':samples,'transientListCountMismatches':transient},'notification':{'cases':len(metrics),'admitted':len(metrics)-excluded,'excluded':excluded,'excludedHeightResiduals':residuals,'presentSamples':obs,'absentSamples':absent,'settledSamples':settled,'maxWidthResidual':maxwidth,'admittedObservationSamples':len(life),'observationPhases':phases},'apps':{'views':2,'exactCellRectangles':51,'newCategoryCells':16,'categorySectionWidthResidual':574,'actions':[0,-25202,-25206]},'widgets':{'repeatExact':True,'hosts':4,'onScreen':3},'clock':{'checkpoints':30,'fittingAdvanceMaxResiduals':errs},'projectedFrames':len(cases),'sha256':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}}
    gpu=load('physical-gpu.json')
    assert gpu['adapter']['vendor']=='apple' and not gpu['adapter']['isFallbackAdapter']
    assert gpu['frames']==len(cases)==55 and gpu['channels']==55*24 and gpu['nonzero']==52 and gpu['maxError']<=2e-3
    assert all(hashlib.sha256((ROOT/('benchmarks/baselines/control-interactive-execution-successor/web-shell-native-material.mjs.prior' if p=='web/shell-native-material.mjs' else p)).read_bytes()).hexdigest()==h for p,h in gpu['sourceSHA256'].items())
    summary['physicalGPU']={k:v for k,v in gpu.items() if k!='sourceSHA256'}
    summary['sha256'][str((E/'physical-gpu.json').relative_to(ROOT))]=hashlib.sha256((E/'physical-gpu.json').read_bytes()).hexdigest()
    put('receipt.json',dump(summary),g)
    print(json.dumps({k:v for k,v in summary.items() if k!='sha256'},sort_keys=True))
if __name__=='__main__':main()
