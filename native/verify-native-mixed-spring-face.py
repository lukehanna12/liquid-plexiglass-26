"""Discriminate solver drift from downstream descriptor arithmetic.
The new captures join the actual residual subtraction and the following
descriptor writes. They do not expose the unrestricted descriptor producer.
"""
import argparse,collections,gzip,hashlib,importlib.util,json,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];P=ROOT/'evidence/qualification/native-mixed-spring-v1'
def load(n):
    s=importlib.util.spec_from_file_location(n,ROOT/('native/verify-native-'+n+'.py'))
    m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
m=load('material-vector-v2');spring=load('spring-batch')
sha=lambda b:hashlib.sha256(b).hexdigest()
F=m.F;word=lambda x:struct.pack('<f',x).hex()
def cl(x,a,b):return F(max(a,min(b,x)))
def face(q,light,reviewed):
    return [cl(q-F(.2 if light else .1),.1,.8),
        cl(q+((.4 if reviewed else F(.4)) if light else .5),.5,.97 if light else .9),
        cl(.75-.5*q if light else .25+q*5/14,.25,.6 if light else .5)]
def check(d,light):
    assert d['complete'] and not d['errors']
    assert d['swiftUUID']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97' and d['designUUID']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
    counts=collections.Counter();lines=[];pending=None;target=None;base=1. if light else 0.
    for r in d['rows']:
        if r['site']=='observer':
            assert target is None;target=struct.unpack('<f',int(r['word'],16).to_bytes(4,'little'))[0]
        elif r['site']=='spring':
            assert target is not None and pending is None and len(r['residuals'])==1
            assert struct.unpack('<3d',bytes.fromhex(r['params']))==(.5,1.,0.)
            o=r['residuals'][0];a,b,z=map(m.snapshot,(o['lhs'],o['rhs'],o['out']))
            assert not any(any(s[1]) or s[2] or s[3] for s in (a,b,z))
            assert m.serialize(m.combine(a,b,True))==m.serialize(z)
            assert a[0]==F(target-base)
            t=m.D(r['time']);state,finished=spring.advance(spring.zero(1),[a[0]],.5,1.,0.,t,'float')
            assert word(state[0][0])==word(b[0])
            q=target if finished else F(base+b[0])
            pending=(t,q,finished)
            counts['exactPosition']+=1;counts['predictedTerminal']+=finished
        elif r['site']=='descriptor':
            if pending is None:
                assert target is None;counts['initialDescriptor']+=1;continue
            t,q,finished=pending;pending=None
            actual=struct.unpack('<8f',bytes.fromhex(r['word'])[:32])
            assert actual[0]==actual[3]==1.
            assert actual[4:7]==((1.,1.,1.) if light else (0.,0.,0.))
            actual=[actual[1],actual[2],actual[7]]
            for reviewed in (False,True):
                vals=face(q,light,reviewed)
                for field,v,z in zip(('black','white','alpha'),vals,actual):
                    counts[('new' if reviewed else 'old')+'Residual:'+field]+=word(v)!=word(z)
            assert word(face(q,light,True)[1])==word(actual[1])
            lines.append(' '.join(['light' if light else 'dark',str(base),str(target),repr(t),word(q),str(int(finished)),*map(word,actual)]))
        else:raise AssertionError(r['site'])
    assert pending is None and target is not None
    assert counts['initialDescriptor']==1 and counts['predictedTerminal']==1
    return dict(counts),lines
def retained():
    counts=collections.Counter()
    for line in (ROOT/'evidence/qualification/backdrop-feedback/face-trajectories.tsv').read_text().splitlines():
        scheme,initial,target,time,black,white,alpha=line.split();initial,target,time,black,white,alpha=map(float,(initial,target,time,black,white,alpha))
        state,finished=spring.advance(spring.zero(1),[F(target-initial)],.5,1.,0.,time,'float')
        q=target if finished else F(initial+state[0][0]);counts['rows']+=1
        for reviewed in (False,True):
            for k,v,z in zip(('black','white','alpha'),face(q,scheme=='light',reviewed),(black,white,alpha)):
                counts[('new' if reviewed else 'old')+'Residual:'+scheme+':'+k]+=word(v)!=word(z)
    assert counts['rows']==90
    assert sum(v for k,v in counts.items() if k.startswith('old'))==52
    assert sum(v for k,v in counts.items() if k.startswith('new'))==45
    assert counts['oldResidual:light:white']==7 and counts['newResidual:light:white']==0
    return dict(counts)
def main():
    p=argparse.ArgumentParser();p.add_argument('--capture',type=Path);a=p.parse_args()
    r=json.loads((P/'receipt.json').read_text());summary={'retained':retained()};lines=[]
    names=['face-light-5625','face-light-34375','face-light-75','face-dark-625','face-light-4375','face-dark-6875']
    if a.capture:
        r['face']={}
        for n in ('Face.swift','face_trace.py'):r['sources'][n]=sha((P/n).read_bytes())
        for path in ['evidence/qualification/backdrop-feedback/face-trajectories.tsv','evidence/qualification/backdrop-feedback/native-traces.json','evidence/qualification/adaptive-descriptor/receipt.json']:
            r['retained'][path]=sha((ROOT/path).read_bytes())
    for n in names:
        if a.capture:
            data=next(l.split(' ',1)[1].encode() for l in (a.capture/(n+'.log')).read_text().splitlines() if l.startswith('PASS24_FACE '))
            f=P/(n+'.json.gz');f.write_bytes(gzip.compress(data,mtime=0))
            r['face'][n]={'path':f.name,'sha256':sha(f.read_bytes()),'rawSHA256':sha(data),'heldOut':n in names[4:]}
        b=r['face'][n];raw=(P/b['path']).read_bytes();assert sha(raw)==b['sha256']
        data=gzip.decompress(raw);assert sha(data)==b['rawSHA256']
        summary[n],z=check(json.loads(data),'light' in n);lines+=z
    assert sum(v.get('exactPosition',0) for v in summary.values())==53
    replay='\n'.join(lines)+'\n'
    if a.capture:
        (P/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        (P/'face-summary.json').write_text(json.dumps(summary,indent=2)+'\n')
        (P/'face-replay.tsv').write_text(replay)
    else:
        assert summary==json.loads((P/'face-summary.json').read_text())
        assert replay==(P/'face-replay.tsv').read_text()
    print(json.dumps(summary,sort_keys=True))
if __name__=='__main__':main()
