"""Resolved two-style face transport, not a physical event or native draw producer.

Discovery and independent held-out owned-process traces preserve both actual
sparse style coefficients. The weighted branch expression is fixed before the
held-out runs. Only the mixed white coefficient is admitted; all black/fill
coefficients remain measured inputs. Single-style mismatches are retained.
"""
import argparse,collections,gzip,hashlib,importlib.util,json,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-interactive-style-v1'
V=ROOT/'evidence/qualification/native-interactive-vector-v1'
def load(name,path):
    s=importlib.util.spec_from_file_location(name,path)
    mod=importlib.util.module_from_spec(s);s.loader.exec_module(mod);return mod
v=load('vector',ROOT/'native/interactive-v1/verify-vector.py')
ref=load('face_matrix',ROOT/'native/tint-v4/verify.py')
F=v.m.F;W=v.face.word
LIGHT='010000004000000000000080910100000000000000005f0306000000000000'
DARK='010000004000000000000080910100000000000000005f0306000000000001'
WINDOW={'active':False,'firstResponder':'NSWindow','key':False,'main':False,'scale':2,'visible':True}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def blend(a,b,w):return F(F(a*F(1-w))+F(b*F(w)))
def run(path,name,held,control):
    j=json.loads(gzip.decompress((path/(name+'.json.gz')).read_bytes()))
    assert j['complete'] and not j['errors']
    assert (j['swiftUUID'],j['designUUID'])==('A8FC6D2D-DFE9-3557-A734-7F2B231F8C97','4A4E8FA7-6AC3-3D6B-B377-FD39089726BA')
    snapshots=[json.loads(x) for x in gzip.decompress((path/(name+'-snapshots.jsonl.gz')).read_bytes()).splitlines()]
    assert len(snapshots)==46
    b=snapshots[0]
    assert (b['style'],b['scheme'],b['held'],b['noEvents'],b['vary'])==('regular','light',held,control,True)
    for i,s in enumerate(snapshots):
        assert s['snapshot']['window']==WINDOW
        if i:
            assert (s['id'],s['sample'])==(1000+(i-1)//3,(i-1)%3)
            if control:assert s['event'] is None
            elif s['event'] is not None:assert s['event']['id']==s['id']
    assert snapshots[-1]['snapshot']['actions']==([] if control else [1010,1013])
    expect=[[0,.5],[1004,.1875 if held else .125],[1006,.8125 if held else .875],[1011,.3125 if held else .25]]
    observations=[];c=collections.Counter();rows=[];res=[];target=None;base=1.;pending=None
    for r in j['rows']:
        if r['site']=='observer':
            if target is not None:base=target
            target=struct.unpack('<f',int(r['word'],16).to_bytes(4,'little'))[0]
            observations.append([r['stage'],target]);seq=v.mix.state();seq_target=None
        elif r['site']=='spring':
            assert pending is None and target is not None and len(r['residuals'])==1
            assert struct.unpack('<3d',bytes.fromhex(r['params']))==(.5,1.,0.)
            a,b,z=map(v.m.snapshot,(r['residuals'][0][k] for k in ['lhs','rhs','out']))
            assert v.m.serialize(v.m.combine(a,b,True))==v.m.serialize(z)
            keys=list(a[2]);mixed=bool(keys)
            assert not any(any(s[1]) or s[3] for s in (a,b,z))
            assert a[0]==F(target-base)
            assert mixed==((base<7/32)!=(target<7/32))
            if mixed:
                assert set(keys)=={LIGHT,DARK}
                assert a[2]=={LIGHT:-1.,DARK:1.} if target<7/32 else a[2]=={LIGHT:1.,DARK:-1.}
                assert b[2].get(LIGHT,0)==-b[2].get(DARK,0)
            t=v.m.D(r['time'])
            x=v.mk(a,keys)
            if seq_target is None:seq_target=x
            assert seq_target==x
            seq,done,_=v.mix.advance(seq,x,(.5,1.,0.),t)
            assert v.position(seq[0],keys)==v.vec(b,keys)
            q=target if done else F(base+seq[0][0])
            dw=float(target<7/32) if done else float(base<7/32)+(seq[0][2][keys.index(DARK)] if mixed else 0.)
            assert 0<=dw<=1
            pending=(q,dw,mixed,r['stage'],v.mix.W(t));c['positions']+=1
        elif r['site']=='descriptor':
            if pending is None:
                assert target is None;c['initialDescriptors']+=1;continue
            q,dw,mixed,stage,t=pending;pending=None;assert stage==r['stage']
            actual=struct.unpack('<8f',bytes.fromhex(r['word'])[:32])
            assert actual[0]==actual[3]==1.
            l=v.face.face(q,True,True);d=v.face.face(q,False,True)
            c['mixedSamples' if mixed else 'singleSamples']+=1
            for i,field in enumerate(('black','white','alpha')):
                raw=actual[(1,2,7)[i]];p=blend(l[i],d[i],dw)
                c['oldResidual:'+field]+=W(l[i])!=W(raw)
                c['weightedResidual:'+field]+=W(p)!=W(raw)
                if W(p)!=W(raw):
                    res.append({'stage':stage,'time':t,'mixed':mixed,'field':field,'predicted':W(p),'observed':W(raw)})
                if mixed and field=='white':assert W(p)==W(raw),(name,stage,t,p,raw)
            if mixed:
                c['qualifiedWhite']+=1
                # Actual descriptor coefficients remain explicit; construct
                # half rows using the retained independent matrix arithmetic.
                m=ref.matrix(actual[2],actual[1],actual[3],actual[4:8])
                half=struct.pack('<12e',*(m[5*i+k] for i in range(3) for k in (0,1,2,4))).hex()
                c['derivedHalfWords']+=12
                rows.append(' '.join([name,str(stage),t,repr(q),repr(dw),*(repr(x) for x in actual[1:]),half]))
    assert pending is None and observations==expect and c['initialDescriptors']==1
    return {'counts':dict(c),'observers':observations,'residuals':res},rows

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--write',action='store_true');args=ap.parse_args()
    retained=['native/interactive-v1/verify-vector.py','native/verify-native-material-vector-v2.py','native/verify-native-mixed-spring.py','native/verify-native-mixed-spring-face.py','native/tint-v4/verify.py','evidence/qualification/native-interactive-vector-v1/receipt.json','evidence/qualification/native-interactive-vector-v1/interactive_trace.py']
    receipt={'schema':1,'target':'25F80 / Apple M2','scope':'Resolved two-style Regular light-host white coefficient from continuous mixed vector, explicit observed black/fill and independent derived half binding; not a private focus/event producer or native output proof.','sources':{x.name:sha(x) for x in sorted(E.iterdir()) if x.is_file() and x.name not in ('receipt.json','replay.tsv')},'retained':{x:sha(ROOT/x) for x in retained},'runs':{}}
    rows=[]
    for path,name,held,control in ((V,'trace',False,False),(V,'trace-control',False,True),(E,'held-event',True,False),(E,'held-control',True,True)):
        receipt['runs'][name],r=run(path,name,held,control);rows+=r
        for suffix in ('.json.gz','-snapshots.jsonl.gz'):
            if path==V:receipt['retained'][str((path/(name+suffix)).relative_to(ROOT))]=sha(path/(name+suffix))
    replay='\n'.join(rows)+'\n';receipt['replaySHA256']=hashlib.sha256(replay.encode()).hexdigest()
    totals=collections.Counter()
    for r in receipt['runs'].values():totals.update(r['counts'])
    receipt['totals']=dict(totals)
    assert totals['positions']==118 and totals['qualifiedWhite']==48 and totals['derivedHalfWords']==576
    assert sum(totals['oldResidual:'+k] for k in ('white','black','alpha'))==143
    assert sum(totals['weightedResidual:'+k] for k in ('white','black','alpha'))==48
    if args.write:
        (E/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n');(E/'replay.tsv').write_text(replay)
    else:
        assert json.loads((E/'receipt.json').read_text())==receipt and (E/'replay.tsv').read_text()==replay
    print(json.dumps(totals,sort_keys=True))
if __name__=='__main__':main()
