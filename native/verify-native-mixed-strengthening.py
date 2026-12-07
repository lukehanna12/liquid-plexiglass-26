"""Passes 23/24 strengthening: actual owned material norm and recurrence sites.

No new private allocator, initialization, early-finish or presentation-clock
claim. Negative and empty observations are retained, never filled in.
"""
import argparse,collections,gzip,hashlib,importlib.util,json,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];P=ROOT/'evidence/qualification/native-mixed-strengthening-v1'
def load(n):
    s=importlib.util.spec_from_file_location(n,ROOT/('native/verify-native-'+n+'.py'))
    m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
private=load('mixed-spring-private');m=private.m
sha=lambda b:hashlib.sha256(b).hexdigest()
W=m.W;D=m.D
def words(q):return m.serialize(m.snapshot(q))
def order(q):
    return [m.style.key(k) for _,k,_ in q['entries']],list(map(m.tint_key,q['extra']['keys']))
def seq(a):return ','.join(map(str,a)) or '-'
def norm(n,rows,c,orders):
    q=n['input'];a,b=order(q);v=m.snapshot(q);partial,extra,total=m.norm(v,a,b)
    assert [struct.pack('<d',x).hex() for x in [partial,extra,total]]==[n['partial'],n.get('extra',n.get('extraNorm')),n['total']]
    rows.append('N '+' '.join([m.serialize(v),seq(a),seq(b),W(partial),W(total),W(extra)]))
    c['norms']+=1
    c['fourTintNorms']+=len(b)==4
    c['mixedFourTintNorms']+=len(b)==4 and v[0]!=0 and bool(a)
    c['nonzeroPairNorms']+=any(v[1])
    if len(b)==4:orders.add(tuple(b))
    return total
def arithmetic(o,rows,c):
    kind=o['op']
    if kind in ('add','sub'):
        a,b,z=map(m.snapshot,[o['lhs'],o['rhs'],o['out']])
        assert m.serialize(m.combine(a,b,kind=='sub'))==m.serialize(z)
        rows.append('A '+' '.join([str(int(kind=='sub')),m.serialize(a),m.serialize(b),m.serialize(z)]))
        states=[a,b,z]
    elif kind=='scale':
        a,z=map(m.snapshot,[o['before'],o['after']]);f=D(o['factor'])
        assert f!=0 and m.serialize(m.scale(a,f))==m.serialize(z)
        rows.append('S '+' '.join([W(f),m.serialize(a),m.serialize(z)]))
        states=[a,z]
    else:raise AssertionError(kind)
    c[kind]+=1;c['fourTintArithmetic']+=any(len(v[3])==4 for v in states)
    c['nonzeroPairArithmetic']+=any(any(v[1]) for v in states)
def projection(sub,vel,acc,params,rows,c):
    # Post-tick resolved state. No inference of the native tick-clock or
    # logical latch: evaluate the existing production advance with zero ticks.
    a,b=order(vel);d,e=order(acc)
    rows.append('P '+' '.join([words(sub['lhs']),words(sub['rhs']),words(vel),words(acc),seq(a),seq(b),seq(d),seq(e),*map(W,struct.unpack('<3d',bytes.fromhex(params)))]))
    c['postTickProjections']+=1
def gate_rows(f,norms,rows,c):
    assert f['end']=='return' and f['early']==0
    gates=f['gates'];assert gates[0]['site']=='gate'
    mx,threshold=D(gates[0]['d0']),D(gates[0]['d1'])
    assert threshold==.0036
    vals={k:v for k,v in norms}
    if 'norm1' in vals and 'norm2' in vals:
        assert mx==max(vals['norm1'],vals['norm2'])
        c['completeMotionGates']+=1
        if mx>threshold:
            assert len(gates)==1 and len(vals)==2
            rows.append('G '+W(mx)+' '+W(threshold)+' - - 0')
            c['motionContinue']+=1;return
        c['completeTerminalGates']+=1
    else:
        assert set(vals)=={'tol','residual'}
        c['partialMotionGates']+=1
    assert mx<=threshold
    assert [g['site'] for g in gates[:3]]==['gate','tolEnd','compare']
    tn,rn=vals['tol'],vals['residual']
    assert tn>0 and D(gates[1]['d0'])==tn
    assert D(gates[2]['d8'])==tn and D(gates[2]['d9'])==rn
    done=rn<=tn
    assert gates[-1]['site']==('finish' if done else 'continue')
    rows.append('G '+' '.join([W(mx),W(threshold),W(tn),W(rn),str(int(done))]))
    c['residualComparisons']+=1;c['normalFinish']+=done;c['residualContinue']+=not done
def replay(name,d,rows,orders):
    assert d['swiftUUID']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
    assert d['designUUID']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
    c=collections.Counter(runs=1)
    expected=[50,51,52,99] if name.startswith('tiny-') else [10,11,12,20,21,22,30,31,32,40,41,42,50,51,52,99]
    assert d['markers']==expected[:len(d['markers'])]
    if name.startswith('confirmed-'):
        assert not d['frames'] and len(d['errors'])==1 and d['errors'][0]['error']=='unqualified extent'
        c['excludedLayoutRuns']+=1;return dict(c)
    assert not d['errors'] and d['markers']==expected
    c['frames']=len(d['frames'])
    if not d['frames']:c['emptyRuns']+=1
    if name.startswith('ticks-'):
        old=private.check(d)
        for k in ['fullTicks','interTickJoins','completeTickAndGateFrames','mergeBoundaryEvents']:c[k]=old[k]
        for f in d['frames']:
            assert f['early']==0 and f['end']=='return'
            for o in f['ops']:
                if o['op']=='norm':norm(o,rows,c,orders)
                else:arithmetic(o,rows,c)
            sub,v,a=f['ops'][-3:];assert [x['op'] for x in [sub,v,a]]==['sub','norm','norm']
            gate_rows(f,[('norm1',D(v['total'])),('norm2',D(a['total']))],rows,c)
            projection(sub,v['input'],a['input'],f['params'],rows,c)
    elif not name.startswith('branch-'):
        for f in d['frames']:
            vals=[(n['role'],norm(n,rows,c,orders)) for n in f['norms']]
            for o in f.get('arithmetic',[]):arithmetic(o,rows,c)
            gate_rows(f,vals,rows,c)
            if f.get('arithmetic') and [n['role'] for n in f['norms']]==['norm1','norm2']:
                assert len(f['arithmetic'])==1 and f['arithmetic'][0]['op']=='sub'
                projection(f['arithmetic'][0],f['norms'][0]['input'],f['norms'][1]['input'],f['params'],rows,c)
    else:assert not d['frames']
    return dict(c)
def main():
    p=argparse.ArgumentParser();p.add_argument('--capture',type=Path);a=p.parse_args()
    if a.capture:
        r={'target':'25F80 / Apple M2 / G14G','startingCommit':'e1bdcb52bcd6b4d099935e4001362e37bf77c5ae','scope':'Owned-process typed witnesses, explicit four-key ordering, actual recurrence and bounded gate; two failed extent experiments are excluded and never retried.','sources':{},'retained':{},'runtime':{},'runs':{}}
        for f in sorted(P.iterdir()):
            if f.suffix in ('.py','.swift'):r['sources'][f.name]=sha(f.read_bytes())
        for path in ['evidence/qualification/native-material-vector-v2/receipt.json','evidence/qualification/native-mixed-spring-v1/receipt.json','evidence/qualification/native-spring-state/receipt.json']:
            r['retained'][path]=sha((ROOT/path).read_bytes())
        for path in ['rust/backdrop_feedback.rs','web/backdrop-feedback.mjs','web/native-compositor.wgsl']:
            r['runtime'][path]=sha((ROOT/path).read_bytes())
        for f in sorted(a.capture.glob('*.log')):
            if not f.name.startswith(('finish-','late-','terminal-','tiny-','branch-','confirmed-','ticks-')) or 'compile' in f.name:continue
            lines=f.read_text().splitlines()
            matched=[l for l in lines if l.startswith(('STRENGTHEN_TRACE ','BRANCH_TRACE ','PASS24_TRACE '))]
            assert len(matched)==1,f
            d=json.loads(matched[0].split(' ',1)[1]);d['windowStates']=[l.split()[1:] for l in lines if l.startswith('WINDOW_STATE ')]
            raw=json.dumps(d,separators=(',',':')).encode();q=P/(f.stem+'.json.gz');q.write_bytes(gzip.compress(raw,mtime=0))
            r['runs'][f.stem]={'path':q.name,'sha256':sha(q.read_bytes()),'rawSHA256':sha(raw)}
    else:r=json.loads((P/'receipt.json').read_text())
    for n,h in r['sources'].items():assert sha((P/n).read_bytes())==h
    for n,h in r['retained'].items():assert sha((ROOT/n).read_bytes())==h
    for n,h in r['runtime'].items():m.verify_source(n,h)
    rows=[];orders=set();summary={};total=collections.Counter();groups=collections.defaultdict(collections.Counter)
    for name,q in sorted(r['runs'].items()):
        z=(P/q['path']).read_bytes();assert sha(z)==q['sha256'];raw=gzip.decompress(z);assert sha(raw)==q['rawSHA256']
        c=replay(name,json.loads(raw),rows,orders);summary[name]=c;total.update(c);groups['held' if '-held' in name else 'discovery'].update(c)
    assert total['fullTicks']==25 and total['interTickJoins']==21
    assert total['normalFinish']==1 and total['completeTerminalGates']==1 and total['residualContinue']==1
    assert total['excludedLayoutRuns']==2 and total['nonzeroPairNorms']==total['nonzeroPairArithmetic']==0
    summary={'totals':dict(total),'groups':{k:dict(v) for k,v in groups.items()},'fourTintOrders':[list(o) for o in sorted(orders)],'runs':summary}
    text='\n'.join(rows)+'\n'
    if a.capture:
        (P/'receipt.json').write_text(json.dumps(r,indent=2)+'\n');(P/'summary.json').write_text(json.dumps(summary,indent=2)+'\n');(P/'replay.tsv').write_text(text)
    else:
        assert summary==json.loads((P/'summary.json').read_text());assert text==(P/'replay.tsv').read_text()
    print(json.dumps({k:v for k,v in summary.items() if k!='runs'},sort_keys=True))
if __name__=='__main__':main()
