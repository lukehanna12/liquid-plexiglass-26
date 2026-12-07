"""Bounded transition producer replay from owned actual callback operands.

The mounted window is non-key/nonactive and may be obscured. No native
presentation pixel, compositor texture or private allocation claim.
"""
import argparse,collections,gzip,hashlib,json,math,struct
from pathlib import Path
from verify import records,rect,inactive,NAMES,close,envelope
ROOT=Path(__file__).resolve().parents[2]
P=ROOT/'evidence/qualification/native-container-transition-strengthening-v1'
OLD=ROOT/'evidence/qualification/native-container-transfer-v1'
P14=ROOT/'evidence/qualification/native-container-v1'
sha=lambda x:hashlib.sha256(x).hexdigest()
F=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
def alpha(p,a):
    q=F(p);return F(q*F(q+F(F(a)*F(1-p))))
def alphas(p):return [F(p),alpha(p,.2),alpha(p,.2),alpha(p,.4)]
def dims(rs):
    return min(min(r[2:]) for r in rs),min(max(rs,key=lambda r:r[2]*r[3])[2:])
def R(i):return [i[k] for k in ('x','y','w','h')]
def sub(a,b):return [x-y for x,y in zip(a,b)]
def lerp(a,b,p):return [x+(y-x)*p for x,y in zip(a,b)]
def near(a,b):return len(a)==len(b) and all(abs(x-y)<1e-8 for x,y in zip(a,b))
def snap(r):
    q=lambda x:math.floor(2*x+.5)/2
    x,y,w,h=r
    return [q(x),q(y),q(x+w)-q(x),q(y+h)-q(y)]
def line(xs):return ' '.join(map(str,xs))
def logical(i):return (i['id'],i.get('effectID',i['id']),i.get('ns',0))
def registration(old,current):
    by={logical(i):i for i in current}
    assert len(by)==len(current)
    keys=[logical(i) for i in old if logical(i) in by]
    return [by[k] for k in keys]+[i for i in current if logical(i) not in keys]
def material_row(name,style,rs,p,obs,rows,counts,residuals,old=False):
    lo,hi=dims(rs)
    v=[x*p for x in inactive(style,lo,hi)]
    errors=[dict(field=k,expected=y,predicted=x) for k,x,y in zip(NAMES,v,obs) if abs(x-y)>=1e-6]
    if old:
        counts['pass14Groups']+=1;counts['pass14Residuals']+=len(errors);counts['pass14ResidualGroups']+=bool(errors)
        if errors:residuals.append(dict(case=name,errors=errors))
    else:
        assert not errors,(name,lo,hi,errors)
        counts['newMaterialGroups']+=1;counts['newMaterialFields']+=18
    rows.append(line([name,style,p,len(rs),*[x for r in rs for x in r],lo,hi,*obs,len(errors)]))
def record_alpha(name,p,obs,rows,c):
    expected=alphas(p)
    assert expected==obs[:4] and obs[4]==expected[3],(name,p,expected,obs)
    rows.append(line([name,p,*obs[:4]]));c['alphaWords']+=4;c['varyingAlphaComparisons']+=2
def morph(name,row,stage,gs,ordered,starts,prior_targets,old_phases,new_phases,rows,mat,c,res):
    assert len(gs)==1 or name.startswith('prior-')
    g,s,es,f,_=gs[0];assert len(es)==len(ordered)
    # Group is already registered; actual current owner and generation tokens
    # are explicit, not a derived allocation. Predict geometry from declared
    # endpoints and actual callback phases, not observer geometry.
    pred=[];fields=[]
    parent=next(x for x in row['graph'] if x['path']=='/'.join(g['path'].split('/')[:2]))
    w=[name,row['stage'],row['frame'],row['scheme'],stage['spacing'],parent['token'],g['token'],s['token'],0,len(es)]
    for (i,e) in zip(ordered,es):
        k=i['id'];a=starts[k];b=R(i);prior=prior_targets.get(k,a);oldp=old_phases.get(k,0.);p=new_phases[k]
        z=lerp(lerp(a,prior,oldp),b,p)
        q=snap(z);assert close(q,rect(e)) and close(q,rect(e,'presentation')),(name,row['stage'],row['frame'],k,q,rect(e))
        assert e['model']['radius']==e['presentation']['radius']==7
        pred.append(q)
        c['geometryElements']+=1
        if prior_targets:c['interruptedElements']+=1
        if name.startswith('prior-'):c['priorGeometryElements']+=1
        if name.startswith('grid-'):c['gridElements']+=1
        if any((x*2)%1==.5 for x in [z[0],z[1],z[0]+z[2],z[1]+z[3]]):c['midpointElements']+=1
        w += [*logical(i),e['token'],*a,*prior,oldp,*b,p,7,*rect(e)]
    assert close(envelope(pred),g['model']['bounds']) and f['inputFaceOpacity']==1
    obs=[f['input'+k] for k in NAMES]
    material_row(f'{name}:{row["stage"]}:{row["frame"]}',0,pred,1.,obs,mat,c,res)
    rows.append(line([*w,*g['model']['bounds'],*obs]))
    c['morphFrames']+=1
def transfer(name,row,stage,gs,alpha_rows,transfer_rows,mat,c,res,witnesses):
    p=stage['plateau'];items=stage['items'];assert len(gs)==2
    # Parent 0 has the retained peer registration order from replaceAppend;
    # parent 1 registers incoming views in declarative traversal.
    orders=[items[1:]+items[:1],items] if name.startswith(('discovery-','held-')) else [items,items]
    if any(x['kind']=='animate' and x['event']==row['stage'] and x['phase']==p and x['type']=='Swift.Double' and x['norm']==1 for x in row['callbacks']):
        witnesses.add(row['stage'])
    expected=[F(1-p),F(p)]
    got=[v[3]['inputFaceOpacity'] for v in gs]
    if got!=expected:
        c['excludedPlateauFrames']+=1
        res.append(dict(case=name,stage=row['stage'],frame=row['frame'],declared=p,faces=got,reason='Actual incoming branch did not follow plateau; do not substitute declared phase for resolved phase'))
        return
    assert row['stage'] in witnesses
    c['plateauFrames']+=1
    graph={v['path']:v for v in row['graph']};style=items[0]['style'];owners=[];actual=[]
    for j,(g,s,es,f,_) in enumerate(gs):
        assert len(es)==len(items)
        q=1-p if j==0 else p
        parent=graph['/'.join(g['path'].split('/')[:2])]
        owners.append([parent['token'],g['token'],s['token'],j])
        rs=[]
        for i,e in zip(orders[j],es):
            x,y,w,h=R(i);dx=min(8,.1*w)*(1-q);dy=min(8,.1*h)*(1-q)
            pred=[x-dx,y-dy,w+2*dx,h+2*dy]
            assert close(pred,rect(e)) and close(pred,rect(e,'presentation')) and e['model']['radius']==7,(name,row['stage'],row['frame'],j,pred,rect(e),e['model']['radius'])
            rs.append(pred);c['plateauElements']+=1
        obs=[f['input'+k] for k in NAMES]
        material_row(f'{name}:{row["stage"]}:{row["frame"]}:{j}',style,rs,q,obs,mat,c,res)
        bl=[f['inputBlurOpacity'+str(k)] for k in range(5)]
        record_alpha(f'{name}:{row["stage"]}:{row["frame"]}:{j}',q,bl,alpha_rows,c)
        assert [f['inputRefractionDistance0'],f['inputRefractionDistance1'],f['inputBleedDistance0'],f['inputBleedDistance1']]==[F(-q),F(-q*.5),F(q),0]
        actual.append(dict(ids=[e['token'] for e in es],rects=[rect(e) for e in es],bounds=g['model']['bounds'],fields=obs,face=f['inputFaceOpacity'],refraction=[f['inputRefractionDistance0'],f['inputRefractionDistance1']],bleed=[f['inputBleedDistance0'],f['inputBleedDistance1']],blur=bl))
    # same TSV layout as prior transfer corpus; this is forward transfer
    # from first to second owner, not the former reverse transfer ordering.
    w=[name,row['frame'],row['scheme'],style,stage['spacing'],p,1,*owners[0],*owners[1],len(items)]
    source_ids={i['id']:v for i,v in zip(orders[0],actual[0]['ids'])}
    target_ids={i['id']:v for i,v in zip(orders[1],actual[1]['ids'])}
    for i in orders[0]:w += [i['id'],source_ids[i['id']],target_ids[i['id']],*R(i),7]
    for a in actual:
        w += [a['face'],*a['refraction'],*a['bleed'],*a['bounds'],*a['fields'],*a['blur']]
        for k,r in zip(a['ids'],a['rects']):w += [k,*r]
    transfer_rows.append(line([*w,*[i['id'] for i in orders[1]]]))
def replay(r):
    counts=collections.Counter();runs={};morph_rows=[];mat=[];residuals=[];alpha_rows=[];transfer_rows=[];registrations=[]
    # Re-evaluate unchanged Pass14 candidate admission and style attribution;
    # only select the short side of the greatest-area realized member.
    for l in (P14/'groups.tsv').read_text().splitlines():
        a=l.split();n=int(a[11]);i=12;rs=[]
        for _ in range(n):rs.append(list(map(float,a[i+1:i+5])));i+=5
        status=int(a[i])
        if not status:counts['pass14Unresolved']+=bool(n);continue
        style,lo,hi,p=map(float,a[i+1:i+5]);obs=list(map(float,a[i+5:]))
        prev=sum(abs(x*p-y)>=1e-6 for x,y in zip(inactive(style,lo,hi),obs));counts['pass14OldResiduals']+=prev;counts['pass14OldResidualGroups']+=bool(prev)
        name=':'.join(a[:3]+[a[4]])
        before=counts['pass14Residuals'];material_row(name,int(style),rs,p,obs,mat,counts,residuals,True)
        assert prev or before==counts['pass14Residuals']
    for name,q in r['runs'].items():
        z=(P/q['path']).read_bytes();assert sha(z)==q['sha256'];raw=gzip.decompress(z);assert sha(raw)==q['rawSHA256']
        stages=json.loads((P/q['stimuli']).read_text());cnt=collections.Counter();last={};registered={};ordered_by_stage={};witnesses=set()
        for row in map(json.loads,raw.splitlines()):
            assert row['nonKey'] and not row['active'] and row['visible'] and row['withinVisibleFrame']
            j=row['stage'];stage=stages[j];assert row['name']==stage['name']
            gs=records(row);cnt['frames']+=1;cnt['namedSourceJoins']+=len(gs);cnt['elementObservations']+=sum(len(x[2]) for x in gs)
            for c in row['callbacks']:
                if c['kind']=='animate':
                    q=stages[c['event']]
                    p=1 if c['time']>=q['duration'] else q.get('plateau',max(0,min(1,c['time']/q['duration'])))
                    assert c['phase']==p and c['nil']==(c['time']>q['duration'])
                    if c['lanes']:assert abs(sum(x*x for x in c['lanes'])-c['norm'])<=1e-8*max(1,c['norm'])
                    cnt['distinctCallbacks']+=1
                elif c['kind']=='transaction':cnt['transactionCallbacks']+=1
                elif c['kind']=='completion':cnt['completionCallbacks']+=1
            if stage['name'].startswith(('phaseTransfer','areaTransfer')):
                transfer(name,row,stage,gs,alpha_rows,transfer_rows,mat,cnt,residuals,witnesses);continue
            if stage['name'].startswith('areaReset'):
                # independently selected unequal-area and equal-area controls
                assert len(gs)==1
                _,_,es,f,_=gs[0];rs=[R(i) for i in stage['items']]
                assert all(close(a,rect(e)) for a,e in zip(rs,es))
                material_row(f'{name}:{j}:{row["frame"]}',stage['items'][0]['style'],rs,1.,[f['input'+k] for k in NAMES],mat,cnt,residuals)
                cnt['areaControls']+=1;continue
            if stage['name'].startswith(('phaseReset','gridReset')):continue
            if name.startswith('grid-') or j in (3,11,12):
                cs=[c for c in row['callbacks'] if c['kind']=='animate' and c.get('lanes')]
                order=stage['items'] if name.startswith('grid-') else list(reversed(stage['items']))
                starts={};prior={};oldp={};newp={}
                for i in order:
                    k=i['id'];a=next(x for x in stages[j-1]['items'] if x['id']==k)
                    if j==12 and not name.startswith('grid-'):
                        a=next(x for x in stages[10]['items'] if x['id']==k)
                        olddest=next(x for x in stages[11]['items'] if x['id']==k);prior[k]=R(olddest)
                        d=sub(prior[k],R(a));old=[c for c in cs if c['event']==11 and c['lanes']==d]
                        if old:last[(11,k)]=old[-1]['phase']
                        oldp[k]=last[(11,k)]
                        d=sub(R(i),lerp(R(a),prior[k],oldp[k]))
                        new=[c for c in cs if c['event']==12 and near(c['lanes'],d)]
                        cnt['retargetDeltaJoins']+=bool(new)
                    else:
                        d=sub(R(i),R(a));new=[c for c in cs if c['event']==j and c['lanes']==d]
                    if new:last[(j,k)]=new[-1]['phase']
                    newp[k]=last[(j,k)];starts[k]=R(a)
                morph(name,row,stage,gs,order,starts,prior,oldp,newp,morph_rows,mat,cnt,residuals)
            # Registration controls use declarative view and effect IDs, not
            # generation tokens or matching by observed geometry. The prior
            # logical registration persists through in-flight stable morphs.
            if not name.startswith(('discovery-','held-')) or j>15:continue
            if row['frame']==0:
                current={}
                for i in stage['items']:current.setdefault(i['style'],[]).append(i)
                ordered_by_stage[j]={s:registration(registered.get(s,[]),xs) for s,xs in current.items()}
                old=registered;registered=ordered_by_stage[j]
                for s,xs in current.items():
                    before=old.get(s,[]);after=registered[s]
                    # runtime test input + expected logical order
                    registrations.append(line([name,j,s,len(before),*[v for i in before for v in logical(i)],len(xs),*[v for i in xs for v in logical(i)],*[v for i in after for v in logical(i)]]))
            # Only the exact settled or immediate-replacement/disabled domain.
            if (not stage['animated'] or j in (1,9) or row['frame']==8) and j!=11:
                assert len(gs)==len(registered)
                for s,items in registered.items():
                    # Distinct style at settled frames: actual group style is
                    # independently identified by geometry already produced.
                    matches=[(g,src,es,f) for g,src,es,f,_ in gs if len(es)==len(items) and all(close(R(i),rect(e)) for i,e in zip(items,es))]
                    assert len(matches)==1,(name,j,row['frame'],s,items,[(g['token'],[rect(e) for e in es]) for g,_,es,_,_ in gs])
                    cnt['registrationFrames']+=1;cnt['registrationElements']+=len(items)
                    if j in (1,9):cnt['immediateReplacementFrames']+=1
        runs[name]=dict(cnt);counts.update(cnt)
    # Reuse old stage-1 exact clock inputs, the unique four-lane delta norm
    # identifies each declared rectangle (both discovery/held schemes).
    for path in sorted(OLD.glob('*.jsonl.gz')):
        if path.name.startswith('transfer-'):continue
        st=json.loads((OLD/(path.name.split('-')[0]+'.json')).read_text());last={};cnt=collections.Counter()
        for row in map(json.loads,gzip.decompress(path.read_bytes()).splitlines()):
            if row['stage']!=1:continue
            items=st[1]['items'][:2];starts={i['id']:R(next(x for x in st[0]['items'] if x['id']==i['id'])) for i in items}
            for i in items:
                d=sub(R(i),starts[i['id']]);norm=sum(x*x for x in d)
                cs=[c for c in row['callbacks'] if c['kind']=='animate' and c['event']==1 and c['norm']==norm and c['type'].startswith('SwiftUI.AnimatablePair<SwiftUI.AnimatablePair<CoreGraphics.CGFloat')]
                if cs:last[i['id']]=cs[-1]['phase']
            morph('prior-'+path.name.split('.')[0],row,st[1],records(row),items,starts,{}, {},last,morph_rows,mat,cnt,residuals)
        runs['prior-'+path.name]=dict(cnt);counts.update(cnt)
    for l in (OLD/'transfer.tsv').read_text().splitlines():
        a=l.split();n=int(a[15]);i=16+8*n;p=float(a[5])/float(a[6])
        for j in range(2):
            bl=list(map(float,a[i+27:i+32]));record_alpha('prior-'+':'.join(a[:2]+[str(j)]),p if j==0 else 1-p,bl,alpha_rows,counts)
            i+=32+5*n
    return dict(counts),runs,{'morph.tsv':morph_rows,'material.tsv':mat,'alpha.tsv':alpha_rows,'transfer.tsv':transfer_rows,'registration.tsv':registrations},residuals
def main():
    a=argparse.ArgumentParser();a.add_argument('--capture',type=Path);arg=a.parse_args()
    if arg.capture:
        r={'startingCommit':'5dcdfe56625d775982baa20a90f5ed3c3e73ff10','target':'25F80 / Apple M2 / G14G','scope':'Owned non-key layer descriptor and public animation callbacks; prior user-reported occlusion/shadow retained. No unobstructed native optical, active-window or original GPU resource claim.','sources':{},'prior':{},'runs':{}}
        for f in P.iterdir():
            if f.name in ('Strengthen.swift','discovery.json','held.json','confirmation.json','grid.json'):r['sources'][f.name]=sha(f.read_bytes())
        for f in [P14/'receipt.json',P14/'groups.tsv',OLD/'receipt.json',OLD/'transfer.tsv',*sorted(OLD.glob('*.jsonl.gz'))]:r['prior'][str(f.relative_to(ROOT))]=sha(f.read_bytes())
        for f in sorted(arg.capture.glob('*.jsonl')):
            raw=f.read_bytes();z=gzip.compress(raw,mtime=0);q=P/(f.name+'.gz');q.write_bytes(z)
            r['runs'][f.stem]={'path':q.name,'sha256':sha(z),'rawSHA256':sha(raw),'stimuli':f.stem.rsplit('-',1)[0]+'.json'}
    else:r=json.loads((P/'receipt.json').read_text())
    for n,h in r['sources'].items():assert sha((P/n).read_bytes())==h
    for n,h in r['prior'].items():assert sha((ROOT/n).read_bytes())==h
    counts,runs,fixtures,residuals=replay(r);summary={'totals':counts,'runs':runs}
    if arg.capture:
        for n,rows in fixtures.items():(P/n).write_text('\n'.join(rows)+'\n')
        (P/'summary.json').write_text(json.dumps(summary,indent=2)+'\n');(P/'residuals.json').write_text(json.dumps(residuals,indent=2)+'\n')
        (P/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
    else:
        for n,rows in fixtures.items():assert '\n'.join(rows)+'\n'==(P/n).read_text()
        assert summary==json.loads((P/'summary.json').read_text()) and residuals==json.loads((P/'residuals.json').read_text())
    print(json.dumps(counts,sort_keys=True))
if __name__=='__main__':main()
