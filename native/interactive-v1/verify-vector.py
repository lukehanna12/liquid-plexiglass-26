"""Paired owned inactive background intervention with/without direct events.
Compare actual residual operands and subsequent descriptor writes, not a
physical event-to-vector producer, private clock or native pixel proof.
"""
import argparse, collections, gzip, hashlib, importlib.util, json, struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-interactive-vector-v1'
def load(name):
    spec=importlib.util.spec_from_file_location(name,ROOT/'native'/('verify-native-'+name+'.py'))
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
m=load('material-vector-v2')
mix=load('mixed-spring')
face=load('mixed-spring-face')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(name):return json.loads(gzip.decompress((E/(name+'.json.gz')).read_bytes()))
def vec(v,keys):
    return ','.join(map(mix.W,[v[0],*v[1],*(v[2].get(k,0.) for k in keys)]))
def mk(v,keys):
    return v[0],v[1],tuple(v[2].get(k,0.) for k in keys)+(0.,)*(2-len(keys)),(None,None)
def position(p,keys):
    return ','.join(map(mix.W,[p[0],*p[1][:2],*p[2][:len(keys)]]))
def check(name):
    j=read(name)
    assert j['complete'] and not j['errors']
    assert (j['swiftUUID'],j['designUUID'])==('A8FC6D2D-DFE9-3557-A734-7F2B231F8C97','4A4E8FA7-6AC3-3D6B-B377-FD39089726BA')
    snapshots=[json.loads(x) for x in gzip.decompress((E/(name+'-snapshots.jsonl.gz')).read_bytes()).splitlines()]
    assert len(snapshots)==46 and snapshots[0]['kind']=='baseline'
    base=snapshots[0]
    assert (base['style'],base['scheme'],base['vary'],base['noEvents'],base['disabled'],base['held'])==('regular','light',True,name=='trace-control',False,False)
    for row in snapshots:
        assert row['snapshot']['window']=={'active':False,'firstResponder':'NSWindow','key':False,'main':False,'scale':2,'visible':True}
    for i,row in enumerate(snapshots[1:]):
        assert (row['id'],row['sample'])==(1000+i//3,i%3)
        if name=='trace-control':assert row['event'] is None
        elif row['event'] is not None:assert row['event']['id']==row['id']
    assert snapshots[-1]['snapshot']['actions']==([] if name=='trace-control' else [1010,1013])
    c=collections.Counter();replay=[];residuals=[];target=None;base=1.;pending=None;observers=[];sequence=None;seq_target=None;seq_keys=None
    for r in j['rows']:
        site=r['site']
        if site=='observer':
            sequence=mix.state();seq_target=None;seq_keys=None
            if target is not None:base=target
            target=struct.unpack('<f',int(r['word'],16).to_bytes(4,'little'))[0]
            observers.append([r['stage'],target]);c['observers']+=1
        elif site=='spring':
            assert pending is None and target is not None and len(r['residuals'])==1
            assert struct.unpack('<3d',bytes.fromhex(r['params']))==(.5,1.,0.)
            a,b,z=map(m.snapshot,(r['residuals'][0][k] for k in ['lhs','rhs','out']))
            assert m.serialize(m.combine(a,b,True))==m.serialize(z)
            keys=list(a[2]);assert len(keys) in (0,2)
            assert all(set(v[2])<=set(keys) and not v[3] and not any(v[1]) for v in (a,b,z))
            assert a[0]==m.F(target-base)
            t=m.D(r['time']);pred,done,_=mix.advance(mix.state(),mk(a,keys),(.5,1.,0.),t)
            p=pred[0]
            actual=vec(b,keys);candidate=position(p,keys)
            reset=seq_target is None
            if reset:seq_target=mk(a,keys);seq_keys=keys
            assert seq_target==mk(a,keys) and seq_keys==keys
            assert t>=sequence[3]-1/300-1e-9
            sequence,seq_done,_=mix.advance(sequence,seq_target,(.5,1.,0.),t)
            continuous=position(sequence[0],keys)
            assert continuous==actual
            c['continuousPositionMatch']+=1;c['continuousTerminalCandidate']+=seq_done
            c['continuousContexts']+=reset
            c['spring']+=1;c['mixed']+=bool(keys);c['exactSubtract']+=1;c['zeroPairLanes']+=6
            c['scalarMatch']+=mix.W(p[0])==mix.W(b[0])
            c['styleWords']+=len(keys)
            c['styleMatch']+=sum(mix.W(x)==mix.W(y) for x,y in zip(p[2][:len(keys)],mk(b,keys)[2][:len(keys)]))
            c['allPositionMatch']+=candidate==actual;c['terminalCandidate']+=done
            if candidate!=actual:residuals.append({'stage':r['stage'],'elapsed':mix.W(t),'candidate':candidate,'observed':actual})
            replay.append(' '.join([name,str(r['stage']),mix.W(t),','.join(keys) or '-',vec(a,keys),actual,vec(z,keys),candidate,str(int(done)),str(int(reset)),str(int(seq_done))]))
            q=target if seq_done else m.F(base+b[0]);pending=(q,r['stage'])
        elif site=='descriptor':
            if pending is None:assert target is None;c['initialDescriptor']+=1;continue
            q,stage=pending;pending=None;assert stage==r['stage']
            actual=struct.unpack('<8f',bytes.fromhex(r['word'])[:32])
            branch='white' if actual[4:7]==(1.,1.,1.) else 'black' if actual[4:7]==(0.,0.,0.) else 'mixed'
            c['branch:'+branch]+=1
            for k,v,w in zip(['black','white','alpha'],face.face(q,True,True),[actual[1],actual[2],actual[7]]):
                c['face:'+k+':'+('match' if face.word(v)==face.word(w) else 'residual')]+=1
    assert pending is None and observers==[[0,.5],[1004,.125],[1006,.875],[1011,.25]]
    assert c['initialDescriptor']==1
    assert not any(r['stage'] in [1000,1001,1002,1003,1008,1009,1010,1014] for r in j['rows'] if r['site']=='spring')
    return {'counts':dict(c),'observers':observers,'positionResiduals':residuals},replay
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--write',action='store_true');args=ap.parse_args()
    inputs=['OwnedInteractiveTrace.swift','interactive_trace.py','trace.json.gz','trace-control.json.gz','trace-snapshots.jsonl.gz','trace-control-snapshots.jsonl.gz']
    retained=['native/verify-native-material-vector-v2.py','native/verify-native-mixed-spring.py','native/verify-native-mixed-spring-face.py','native/interactive-v1/verify.py']
    receipt={'schema':1,'scope':'Owned inactive regular light background changes; matched direct events and no-event control; private residual subtraction and subsequent descriptor readback; debugger-perturbed times; no event-exclusive vector producer or native draw proof.','sources':{x:sha(E/x) for x in inputs},'retained':{x:sha(ROOT/x) for x in retained},'runs':{}}
    lines=[]
    for n in ('trace','trace-control'):
        receipt['runs'][n],rows=check(n);lines.extend(rows)
    replay='\n'.join(lines)+'\n'
    receipt['replaySHA256']=hashlib.sha256(replay.encode()).hexdigest()
    if args.write:
        (E/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n')
        (E/'replay.tsv').write_text(replay)
    else:
        assert json.loads((E/'receipt.json').read_text())==receipt
        assert (E/'replay.tsv').read_text()==replay
    print(json.dumps(receipt['runs']))
if __name__=='__main__':main()
