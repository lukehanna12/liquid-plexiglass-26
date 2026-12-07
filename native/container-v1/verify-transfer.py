"""Owned non-key mounted transition graph and callback replay.

The user observed window occlusion/shadow. No optical output or active-window
claim follows from these model/presentation-layer descriptor observations.
"""
import argparse,collections,gzip,hashlib,json,math,struct
from pathlib import Path
from verify import records,rect,inactive,NAMES,close,envelope
ROOT=Path(__file__).resolve().parents[2]
P=ROOT/'evidence/qualification/native-container-transfer-v1'
sha=lambda b:hashlib.sha256(b).hexdigest()
F=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
W=lambda x:struct.pack('<f',x).hex()
def emit(v):return ' '.join(map(str,v))
def transfer(stages,row,gs,counts,rows,residuals,name):
    if row['stage'] not in (1,2) or len(gs)!=2:return
    stage=stages[row['stage']];items=stage['items'];style=items[0]['style'];assert style in (0,1)
    assert all(i['style']==style and i['shape']==1 and i['union']==-1 and i['parent']==items[0]['parent'] for i in items)
    # The isolated stage 2 actually calls the custom animation with the time
    # used by the scalar channel. No wall time, curve fitting or geometry
    # inversion. Forward stage 1 has only a narrowed observer phase.
    reverse=row['stage']==2
    cs=[c for c in row['callbacks'] if c['kind']=='animate' and c['event']==2 and c['type']=='Swift.Double' and c['norm']==1]
    if reverse:
        assert cs
        t=cs[-1]['time'];phase=min(1,max(0,t/stage['duration']))
        assert F(phase)==gs[0][3]['inputFaceOpacity']
        assert F(1-phase)==gs[1][3]['inputFaceOpacity']
        counts['actualClockFrames']+=1
    else:
        phase=gs[1][3]['inputFaceOpacity'];t=None
        counts['roundedPhaseFrames']+=1
    assert abs(gs[0][3]['inputFaceOpacity']+gs[1][3]['inputFaceOpacity']-1)<1e-7
    counts['complementaryPhaseFrames']+=1
    # Stage 1: outgoing parent first; stage 2: incoming parent first.
    # Source owner path is scoped to this frame; weak generation tokens are
    # not the logical view identifiers or actual GPU allocations.
    assert [g[0]['path'].split('/')[1] for g in gs]==['1','2']
    graph={x['path']:x for x in row['graph']}
    owners=[];actual=[];base=[]
    for j,(g,src,els,f,masks) in enumerate(gs):
        assert len(els)==len(items)
        parent=graph['/'.join(g['path'].split('/')[:2])]
        owners.append([parent['token'],g['token'],src['token'],j])
        # Geometry/fields from actual full precision phase, not readback.
        p=phase if (j==0)==reverse else 1-phase
        assert abs(F(p)-f['inputFaceOpacity'])<1e-7
        rs=[]
        for i,e in zip(items,els):
            x,y,w,h=[i[k] for k in ('x','y','w','h')]
            dx=min(8,.1*w)*(1-p);dy=min(8,.1*h)*(1-p)
            pred=[x-dx,y-dy,w+2*dx,h+2*dy];rs.append(pred)
            assert close(pred,rect(e)) and close(pred,rect(e,'presentation')) and e['model']['radius']==e['presentation']['radius']==7
            counts['transferGeometryElements']+=1
            counts['clockGeometryElements' if reverse else 'roundedGeometryElements']+=1
        ds=[min(x[2:]) for x in rs];v=[x*p for x in inactive(style,min(ds),max(ds))]
        expected=[f['input'+k] for k in NAMES]
        err=[abs(a-b) for a,b in zip(v,expected)]
        if not reverse:
            q=f['inputFaceOpacity'];qrs=[]
            for i in items:
                w,h=i['w'],i['h'];qrs.append(min(w+2*min(8,.1*w)*(1-q),h+2*min(8,.1*h)*(1-q)))
            direct=[x*q for x in inactive(style,min(qrs),max(qrs))]
            for k,a,b in zip(NAMES,direct,expected):
                if abs(a-b)>=1e-6:
                    counts['individualRoundedResiduals']+=1
                    residuals.append(dict(run=name,stage=row['stage'],frame=row['frame'],group=g['token'],field=k,expected=b,predicted=a,control='individualRoundedFaceOpacity'))
        if reverse:assert max(err)<1e-12
        for k,a,b,er in zip(NAMES,v,expected,err):
            counts['transferScalarFields']+=1
            if reverse:counts['clockScalarFields']+=1
            if er>=1e-6:
                counts['roundedScalarResiduals']+=1
                residuals.append(dict(run=name,stage=row['stage'],frame=row['frame'],group=g['token'],field=k,expected=b,predicted=a))
            else:counts['transferMatchingFields']+=1
        # Observe exact Float32 phase transport; no claim of exact blur
        # opacity producer. This simple polynomial is retained as a diagnostic.
        for k,v0 in [('inputRefractionDistance0',F(-p)),('inputRefractionDistance1',F(-.5*p)),('inputBleedDistance0',F(p)),('inputBleedDistance1',0)]:
            if reverse:assert f[k]==v0
        if reverse:
            for k,a in [('inputBlurOpacity1',.2),('inputBlurOpacity3',.4)]:
                counts['blurCandidateDistinctFields']+=1
                if F(F(p)*F(F(a)+(1-F(a))*F(p)))!=f[k]:counts['blurCandidateResiduals']+=1
        assert all(f['inputBlurDistance'+str(k)]==0 for k in range(5))
        assert f['inputSDRHoldingToneEnabled']==False and f['inputRefractionOpacity']==0
        actual.append(dict(ids=[e['token'] for e in els],rects=[rect(e) for e in els],bounds=g['model']['bounds'],fields=expected,face=f['inputFaceOpacity'],refraction=[f['inputRefractionDistance0'],f['inputRefractionDistance1']],bleed=[f['inputBleedDistance0'],f['inputBleedDistance1']],blur=[f['inputBlurOpacity'+str(k)] for k in range(5)]))
    assert len({x for o in owners for x in o[:3]})==6
    assert len(set(actual[0]['ids']+actual[1]['ids']))==2*len(items)
    # Supply exact generation tokens and logical inputs only for full-clock
    # admitted frames. Do not turn rounded-phase residuals into exact fixtures.
    if reverse:
        from_,to=owners[1],owners[0]
        for i,a,b in zip(items,actual[1]['ids'],actual[0]['ids']):
            base.append([i['id'],a,b,*[i[k] for k in ('x','y','w','h')],7])
        rowout=[name,row['frame'],row['scheme'],style,stage['spacing'],t,stage['duration'],*from_,*to,len(base)]
        for b in base:rowout+=b
        for a in actual:
            rowout += [a['face'],*a['refraction'],*a['bleed'],*a['bounds'],*a['fields'],*a['blur']]
            for rid,rr in zip(a['ids'],a['rects']):rowout += [rid,*rr]
        rows.append(emit(rowout))
def replay(r):
    totals=collections.Counter();runs={};rows=[];residuals=[];ownership=[]
    for name,q in r['runs'].items():
        z=(P/q['path']).read_bytes();assert sha(z)==q['sha256'];raw=gzip.decompress(z);assert sha(raw)==q['rawSHA256']
        stages=json.loads((P/q['stimuli']).read_text());cnt=collections.Counter();prev_g={};prev_e={}
        for row in map(json.loads,raw.splitlines()):
            assert row['nonKey'] and not row['active'] and row['visible'] and row['withinVisibleFrame']
            assert row['name']==stages[row['stage']]['name']
            gs=records(row);cnt['frames']+=1;cnt['namedSourceJoins']+=len(gs)
            cnt['elements']+=sum(len(x[2]) for x in gs)
            # Exact model and presentation envelopes checked by retained
            # records(), using separately observed ordered geometry.
            new_g={g['token']:(s['token'],i) for i,(g,s,_,_,_) in enumerate(gs)}
            new_e={e['token']:(g['token'],s['token'],j) for g,s,els,_,_ in gs for j,e in enumerate(els)}
            for typ,old,new in [('Group',prev_g,new_g),('Element',prev_e,new_e)]:
                cnt[typ+'Created']+=len(new.keys()-old.keys());cnt[typ+'Removed']+=len(old.keys()-new.keys());cnt[typ+'Retained']+=len(old.keys()&new.keys())
                cnt[typ+'OwnerChanges']+=sum(old[k][:-1]!=new[k][:-1] for k in old.keys()&new.keys())
                cnt[typ+'OrderChanges']+=sum(old[k][-1]!=new[k][-1] for k in old.keys()&new.keys())
            prev_g,prev_e=new_g,new_e
            # All groups/element tokens retained including empty groups.
            ownership.append(emit([name,row['stage'],row['frame'],len(gs),*[v for g,s,es,_,_ in gs for v in [g['token'],s['token'],s['extra']['smoothness'],*g['model']['bounds'],len(es),*[v for e in es for v in [e['token'],*rect(e)]]]]]))
            for c in row['callbacks']:
                if c['kind']=='animate':
                    d=stages[c['event']]['duration'];p=min(1,max(0,c['time']/d))
                    assert c['phase']==p and c['nil']==(c['time']>d) and c['logicalOut']==(c['logicalIn'] or c['time']>=d)
                    cnt['animationCallbacks']+=1
                    if c['type']=='Swift.Double':
                        assert abs(c['outNorm']-c['norm']*p*p)<=1e-8*max(1,c['norm'])
                        cnt['scalarCallbacks']+=1
                elif c['kind']=='transaction':
                    if c['event']:
                        assert c['stage']==stages[c['event']]['name']
                        cnt['markedTransactions']+=1
                elif c['kind']=='completion':cnt['completionCallbacks']+=1
                else:raise AssertionError(c)
            if name.startswith('transfer-'):transfer(stages,row,gs,cnt,rows,residuals,name)
        runs[name]=dict(cnt);totals.update(cnt)
    return dict(totals),runs,rows,residuals,ownership
def main():
    a=argparse.ArgumentParser();a.add_argument('--capture',type=Path);arg=a.parse_args()
    if arg.capture:
        r={'scope':'Owned non-key mounted model/presentation graphs and actual callback clock; user reported partial obstruction by another window and its shadow. No unobstructed or active native optical/pixel proof.','target':'25F80 / Apple M2 / G14G','startingCommit':'1b5071d9e4b07e057e725fe4951d833ab38652a8','sources':{},'prior':{},'runs':{}}
        for f in P.glob('*.swift'):r['sources'][f.name]=sha(f.read_bytes())
        for f in P.glob('*.json'):
            if f.name not in ('receipt.json','summary.json','residuals.json'):r['sources'][f.name]=sha(f.read_bytes())
        for p in ['evidence/qualification/native-container-v1/receipt.json','evidence/qualification/native-transition-control-closure/manifest.json','evidence/qualification/native-temporal-frame-v1/mounted-receipt.json','evidence/qualification/native-mixed-strengthening-v1/receipt.json']:r['prior'][p]=sha((ROOT/p).read_bytes())
        for f in sorted(arg.capture.glob('*.jsonl')):
            raw=f.read_bytes();z=gzip.compress(raw,mtime=0);q=P/(f.name+'.gz');q.write_bytes(z)
            r['runs'][f.stem]={'path':q.name,'sha256':sha(z),'rawSHA256':sha(raw),'stimuli':f.stem.rsplit('-',1)[0]+'.json'}
    else:r=json.loads((P/'receipt.json').read_text())
    for n,h in r['sources'].items():assert sha((P/n).read_bytes())==h
    for n,h in r['prior'].items():assert sha((ROOT/n).read_bytes())==h
    totals,runs,rows,residuals,ownership=replay(r)
    out={'totals':totals,'runs':runs}
    if arg.capture:
        (P/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        (P/'summary.json').write_text(json.dumps(out,indent=2)+'\n')
        (P/'residuals.json').write_text(json.dumps(residuals,indent=2)+'\n')
        (P/'transfer.tsv').write_text('\n'.join(rows)+'\n')
        (P/'ownership.tsv').write_text('\n'.join(ownership)+'\n')
    else:
        assert out==json.loads((P/'summary.json').read_text())
        assert residuals==json.loads((P/'residuals.json').read_text())
        assert '\n'.join(rows)+'\n'==(P/'transfer.tsv').read_text()
        assert '\n'.join(ownership)+'\n'==(P/'ownership.tsv').read_text()
    print(json.dumps(totals,sort_keys=True))
if __name__=='__main__':main()
