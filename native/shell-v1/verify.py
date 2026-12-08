"""Source-bound Pass 30 public typography, AX geometry and owned graph receipt.

The graph observations establish exact declared-profile filter inputs, not the
original system compositor's state selector, masks, textures or timing.
"""
import argparse
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-shell-v1'
def load(p):
    return json.loads(p.read_text())
def dump(v):
    return json.dumps(v,indent=2,ensure_ascii=True)+'\n'
def put(name,text,generate):
    p=E/name
    if generate:
        p.write_text(text)
    else:
        assert p.read_text()==text,name
def sha(p):
    # Historical Pass 30 receipts remain bound to the exact original bytes.
    historical={
        ROOT/"native/shell-v1/verify.py":"native-shell-v1-verify.py.prior",
        ROOT/"web/shell-layout.mjs":"web-shell-layout.mjs.prior",
        ROOT/"rust/shell.rs":"rust-shell.rs.prior",
    }
    if p in historical:p=ROOT/"benchmarks/baselines/native-shell-v2"/historical[p]
    return hashlib.sha256(p.read_bytes()).hexdigest()
def fields(lines):
    result={}
    f=None
    for line in lines:
        if line.startswith('FILTER type='):
            f=line.removeprefix('FILTER type=')
        elif line.startswith('INPUT '):
            assert f
            _,key,value=line.split(' ',2)
            k=f+'/'+key
            assert k not in result,k
            result[k]=value
    return result

def main():
    a=argparse.ArgumentParser();a.add_argument('--generate',action='store_true');args=a.parse_args()
    counts={};clock=[];excluded=[];raw=[]
    for name in ['text-placement','text-placement-heldout','text-placement-tabs']:
        p=E/(name+'.json');raw.extend([p,E/(name+'.swift')]);d=load(p)
        assert d['target']=='25F80 arm64'
        n=0;res=[]
        for r in d['rows']:
            text=d['strings'][r['textIndex']]
            v=[r[k] for k in ('advance','trailing','width','flush','offset')]
            adv,t,w,f,actual=v
            assert 0<=t<=adv and w>=0 and 0<=f<=1
            expected=0 if w==0 else f*(w-(adv-t))
            if '\t' in text:
                excluded.append((name,r,expected))
                if actual!=expected:res.append(abs(actual-expected))
            else:
                assert expected==actual,(name,r,expected)
                clock.append(' '.join(str(x) for x in v))
                n+=1
        counts[name]={'rows':len(d['rows']),'admittedTabFree':n,'excludedTabRows':len(d['rows'])-n,'tabCounterexamples':len(res),'maximumExcludedResidual':max(res,default=0)}
    assert len(clock)==5850
    assert sum(x['tabCounterexamples'] for x in counts.values())>0
    put('clock-align.txt','\n'.join(clock)+'\n',args.generate)
    # Two independent invocations, only public AX role and bounds; no labels.
    ax=load(E/'shell-ax.json');ax2=load(E/'shell-ax-repeat.json')
    raw.extend([E/'shell-ax.swift',E/'shell-ax.json',E/'shell-ax-repeat.json'])
    assert ax==ax2 and ax['trusted']
    dl=ax['dock']['children']
    assert len(dl)==1 and dl[0]['role']=='AXList'
    items=dl[0]['children']
    assert len(items)==39 and all(x['role']=='AXDockItem' and len(x['rect'])==4 for x in items)
    assert ax['dockSettings']['tilesize']==46 and not ax['dockSettings']['magnification']
    widths=[r['rect'][2] for r in items]
    assert sum(w<30 for w in widths)==2
    assert 43.15<max(widths)<43.17
    seam=max(abs(x['rect'][0]+x['rect'][2]-y['rect'][0]) for x,y in zip(items,items[1:]))
    assert seam>0 and seam<0.001
    put('dock-regions.json',dump({'rect':dl[0]['rect'],'regions':[{'id':f'item-{i}','rect':r['rect'],'enabled':True} for i,r in enumerate(items)]}),args.generate)
    # Compare each actual post-update graph to the original graph tied to the
    # retained binding. Compare the complete printed filter field collection,
    # not just a count or a new self-derived expected value.
    previous=load(ROOT/'evidence/qualification/shell-materials/receipt.json')['profiles']
    cases=[];raw.extend([E/'OwnedShell.swift',E/'graph-first.log'])
    for key,p in sorted(previous.items()):
        log=E/(key+'.log');raw.append(log)
        before=fields(p['graph'])
        assert len(before)==59
        segments=log.read_text().split('PHASE ')[1:]
        assert len(segments)==5
        profile,scheme=key.rsplit('-',1)
        kind=profile.removesuffix('-subdued')
        subdued=profile.endswith('-subdued')
        elapsed=-1
        for i,segment in enumerate(segments):
            lines=segment.splitlines()
            phase,w,h,g,t=map(float,lines[0].split())
            assert phase==i and t>elapsed;elapsed=t
            assert float(g)==[0.5,0.12,0.88,0.88,0.5][i]
            backdrop=[x for x in lines if x.startswith('LAYER 3 CABackdropLayer ')]
            assert len(backdrop)==1 and list(map(float,backdrop[0].split()[-2:]))==[w,h]
            scale=[x for x in lines if x.startswith('SCALE ')]
            want=0.5 if kind=='dock' else 0.25
            assert scale==[f'SCALE Optional({want})']
            assert lines.count('CAPTURE')==1
            assert fields(lines)==before,(key,i)
            cases.append({'profile':profile,'kind':kind,'scheme':scheme,'subdued':subdued,'phase':i,'width':w,'height':h,'gray':g,'radius':min(25 if kind=='dock' else 20 if kind=='notification' else 24,w/2,h/2),'backdropScale':want})
        q=cases[-5:]
        assert (q[3]['width'],q[3]['height'])!=(q[0]['width'],q[0]['height'])
        assert (q[4]['width'],q[4]['height'])==(q[0]['width'],q[0]['height'])
    assert len(cases)==60
    # Actual same-view declaration/appearance changes, after settled updates.
    # No native transaction clock or transition curve is inferred from IPC time.
    raw.append(E/'OwnedShellTransition.swift')
    for kind in ['apps','dock','notification','widget']:
        p=E/('transition-'+kind+'.log');raw.append(p)
        segments=p.read_text().split('PHASE ')[1:]
        assert len(segments)==5
        for i,seg in enumerate(segments):
            lines=seg.splitlines()
            phase,w,h,g,scheme,sub,appearance,t=lines[0].split()
            w,h,g,t=map(float,(w,h,g,t))
            subdued=sub=='subdued'
            assert int(phase)==i and scheme==['dark','light','light','dark','dark'][i]
            assert subdued==(kind in ['notification','widget'] and i in [2,3])
            assert appearance==('NSAppearanceNameDarkAqua' if scheme=='dark' else 'NSAppearanceNameAqua')
            profile=kind+('-subdued' if subdued else '')
            assert fields(lines)==fields(previous[profile+'-'+scheme]['graph'])
            assert [x for x in lines if x.startswith('LAYER 3 CABackdropLayer ')]==[f'LAYER 3 CABackdropLayer {w} {h}']
            scale=0.5 if kind=='dock' else 0.25
            assert [x for x in lines if x.startswith('SCALE ')]==[f'SCALE Optional({scale})']
            assert lines.count('CAPTURE')==1
            cases.append({'profile':profile,'kind':kind,'scheme':scheme,'subdued':subdued,'phase':i,'width':w,'height':h,'gray':g,'radius':min(25 if kind=='dock' else 20 if kind=='notification' else 24,w/2,h/2),'backdropScale':scale})
    assert len(cases)==80
    put('shell-cases.json',dump(cases),args.generate)
    put('shell-inputs.txt',''.join(' '.join(str(v) for v in [c['kind'],c['scheme'],int(c['subdued']),c['width'],c['height'],c['gray'],c['radius'],c['phase']])+'\n' for c in cases),args.generate)
    # Fresh actual system Apps geometry. The AX outer window includes a
    # 40-point margin; the content-panel origin is not the window origin.
    public=load(E/'public-apps.json')
    assert public['trusted'] and public['panelObserved'] and public['previousApplicationRestored']
    def descendants(node):
        yield node
        for c in node.get('children',[]):yield from descendants(c)
    nodes=[n for a in public['after'] if 'tree' in a for n in descendants(a['tree'])]
    win=next(n for n in nodes if n.get('subrole')=='AXSystemDialog')
    wx,wy,ww,wh=win['rect'];px,py=wx+40,wy+40
    assert [ww-80,wh-80]==[844,577]
    search=next(n for n in nodes if n.get('subrole')=='AXSearchField')
    assert search['rect']==[px+59,py+11,729,34]
    category=next(n for n in nodes if n['role']=='AXScrollArea' and n.get('rect')==[px+20,py+67,804,24])
    tabs=[n['rect'] for n in category['children'] if n['role']=='AXButton']
    assert len(tabs)==14 and all(b[0]-a[0]-a[2]==8 for a,b in zip(tabs,tabs[1:]))
    sec=[n for n in nodes if n.get('subrole')=='AXSectionList' and n.get('rect')]
    assert len(sec)==2
    cell_rows=[];section_rows=[];counts_grid=[]
    for n in sec:
        x,y,w,h=n['rect'];r=[x-px,y-py,w,h]
        cells=[c['rect'] for c in n['children'] if c['role']=='AXCell']
        counts_grid.append(len(cells))
        assert w==804 and h==92+(len(cells)//7-1)*102
        section_rows.append(r)
        for i,c in enumerate(cells):
            expected=[x+(int((i%7)*(804/7)*2+0.5))/2,y+(i//7)*102,115,92]
            assert c==expected,(i,c,expected)
            cell_rows.append([c[0]-px,c[1]-py,c[2],c[3]])
    assert counts_grid==[7,28] and section_rows==[[20,113,804,92],[20,230,804,398]]
    put('apps-grid.txt',''.join(' '.join(str(v) for v in r)+'\n' for r in cell_rows),args.generate)
    # The two narrow Dock items have actual AX separator subroles.
    dock=load(E/'public-dock.json')
    assert dock['trusted']
    dock_items=[n for n in descendants(dock['roots'][0]['tree']) if n['role']=='AXDockItem']
    separators=[n for n in dock_items if n.get('subrole')=='AXSeparatorDockItem']
    assert len(dock_items)==39 and len(separators)==2
    assert all(n['rect'][2]==19.4210205078125 for n in separators)
    # Geometry-only synthetic notification candidates, not private content
    # association, native scheduler timestamps or exact dismissal curves.
    notifs=load(E/'notification-ax.json')
    assert notifs['trusted'] and len(notifs['cases'])==2
    notification_summary=[]
    for c,expected_h in zip(notifs['cases'],[57,104.5]):
        assert c['commandStatus']==0 and len(c['frames'])==24
        rects=[v['rect'] for f in c['frames'] for v in f['newCandidates'] if v['role']=='AXGroup']
        assert rects and all(r[1:]==[50,344,expected_h] for r in rects)
        settled=[r for r in rects if r[0]==1350]
        assert settled
        notification_summary.append({'contentCase':c['contentCase'],'observations':len(rects),'settledCount':len(settled),'size':[344,expected_h],'settledRect':settled[0]})
    cg=load(E/'public-notification.json')
    assert cg['syntheticCommandStatus']==0
    cg_bounds=sorted({tuple(v['rect']) for f in cg['frames'] for v in f['newGeometry']})
    assert cg_bounds==[(0,0,1710,1107)]
    widgets=load(E/'public-widgets.json')
    assert widgets['trusted'] and not widgets['publicWindowGeometry']
    raw.extend(E/x for x in ['PublicShell.swift','public-apps.json','public-dock.json','public-notification.json','public-widgets.json','NotificationAX.swift','notification-ax.json'])
    public_summary={'apps':{'outerWindow':win['rect'],'contentRect':[px,py,844,577],'categoryTabs':len(tabs),'categoryGap':8,'sectionCounts':counts_grid,'exactCellRectangles':len(cell_rows),'exactSectionRectangles':len(section_rows),'scrollThumbHeight':next(n['rect'][3] for n in nodes if n['role']=='AXValueIndicator')},'dock':{'separatorSubroles':len(separators)},'notification':notification_summary,'notificationWindowDiagnostic':'Only full-screen container bounds, no banner size from CGWindowList.','widgets':'Public WindowManager root available, no widget windows in this session.'}

    source=[ROOT/'evidence/qualification/shell-materials'/p for p in ['Graph.swift','Call.s','Filter.m','receipt.json']]
    source.extend([ROOT/'docs/native/clock-font.swift',ROOT/'native/shell-v1/verify.py'])
    summary={'schema':1,'target':'25F80 / Apple M2 / G14G','publicSystemGeometry':public_summary,'scope':'Tab-free public CoreText line placement, public AX realized Dock rectangles, owned nonvisible native declarations and graph values. No native shell compositor, automatic private layout/state, event timing or actual framebuffer equivalence.','clock':counts,'clockAdmitted':len(clock),'clockResiduals':0,'dock':{'repeatExact':True,'items':len(items),'narrowItems':2,'configuredTile':46,'maxRealizedItemWidth':max(widths),'largestAdjacentSeam':seam,'listBounds':dl[0]['rect']},'material':{'profiles':12,'graphObservations':len(cases),'exactFilterFields':len(cases)*59,'residuals':0,'changedGeometry':16,'restoredGeometry':16,'backdropScaleJoins':len(cases),'sameViewDeclarationCheckpoints':20},'sha256':{str(p.relative_to(ROOT)):sha(p) for p in sorted(raw+source+[E/'clock-align.txt',E/'shell-cases.json',E/'dock-regions.json',E/'apps-grid.txt',E/'shell-inputs.txt'])}}
    gpu=load(E/'physical-gpu.json')
    assert gpu['adapter']['vendor']=='apple' and not gpu['adapter']['isFallbackAdapter']
    assert (gpu['frames'],gpu['groupFrames'],gpu['gridFrames'],gpu['channels'])==(96,5,3,2496)
    assert gpu['maxError']<=2e-3 and gpu['maxCpuError']<=2e-5
    assert gpu['clockQueries']==576 and gpu['actualHostQueries']==288 and gpu['clockMaxError']<=2e-4
    assert gpu['clockInside']>0 and gpu['clockOutside']>0
    assert all(sha(ROOT/p)==h for p,h in gpu['sourceSHA256'].items())
    summary['physicalGPU']={k:v for k,v in gpu.items() if k!='sourceSHA256'}
    summary['sha256']['evidence/qualification/native-shell-v1/physical-gpu.json']=sha(E/'physical-gpu.json')
    put('receipt.json',dump(summary),args.generate)
    print(json.dumps({k:v for k,v in summary.items() if k!='sha256'},sort_keys=True))
if __name__=='__main__':
    main()
