"""Independently replay public SwiftUI native spring receipts and derive portable tests."""
import collections
import hashlib
import json
import math
import struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-spring-batch'
D=lambda w:struct.unpack('>d',bytes.fromhex(w))[0]
W=lambda x:struct.pack('>d',x).hex()
FW=lambda x:struct.pack('>f',x).hex()
def F(x):
    try:return struct.unpack('<f',struct.pack('<f',x))[0]
    except OverflowError:return math.copysign(math.inf,x)
def norm(v,kind):
    if kind=='float':return F(v[0]*v[0])
    if kind=='pair':return (v[0]*v[0]+v[1]*v[1])+(v[2]*v[2]+v[3]*v[3])
    return v[0]*v[0]
def zero(n):return ([0.]*n,[0.]*n,[0.]*n,0.,0.,0.,False)
def advance(s,x,r,d,b,elapsed,kind):
    f=F if kind=='float' else float
    p,v,a,t,start,bd,logical=s
    assert all(math.isfinite(y) and abs(y)<=1e100 for z in (p,v,a,x) for y in z)
    effective=r
    if b>0 and bd!=0:
        u=max(0,min(1,(elapsed-start)/b))
        effective=r+bd*(1-u*u*(3-(u+u)))
    omega=2*math.pi/effective if effective>0 else math.inf
    k=min(omega*omega,44999.99999999999)
    c=f(-d*(2*math.sqrt(k)));k=f(k)
    if elapsed-t>1:t=elapsed-1/60
    h=f(1/300);hh=f(1/600)
    while t<elapsed:
        mid=[f(y+f(z*hh)) for y,z in zip(v,a)]
        p=[f(y+f(m*h)) for y,m in zip(p,mid)]
        a=[f(f(m*c)+f(f(y-z)*k)) for m,y,z in zip(mid,x,p)]
        v=[f(m+f(z*hh)) for m,z in zip(mid,a)]
        t+=1/300
    if not all(math.isfinite(y) for z in (p,v,a) for y in z):raise OverflowError('native state')
    norms=[norm(v,kind),norm(a,kind),norm([f(y-z) for y,z in zip(x,p)],kind),norm([f(y*f(.01)) for y in x],kind)]
    if not all(math.isfinite(y) for y in norms):raise OverflowError('native norm')
    vn,an,rn,tn=norms
    done=max(vn,an)<=.0036 and (tn<=0 or rn<=tn)
    return (p,v,a,t,start,bd,logical or elapsed-start>=effective),done
def merge(s,x,old,new,elapsed,kind):
    sampled,done=advance(s,x,*old,elapsed,kind)
    return (x if done else sampled[0],s[1],s[2],elapsed,elapsed,old[0]-new[0],sampled[-1])
def words(x,kind):
    word=FW if kind=='float' else W
    return [word(y) for y in x] if kind=='pair' else word(x[0])
def csv(x):return ','.join(x) if isinstance(x,list) else x
def replay(d):
    counts=collections.Counter();fixture=[]
    kinds={'double':'scalar64','float':'scalar32','pair':'pair64'}
    for run in d['runs']:
        kind=run['kind'];vector=kind if kind in kinds else {'float-merge':'float','pair-merge':'pair'}.get(kind,'double')
        n=4 if vector=='pair' else 1
        s=zero(n);fixture.append('Z '+kinds[vector]);counts['contexts']+=1
        if kind in kinds:
            stages=[dict(run,blend=W(0.))]
        elif kind in ('merge','merge-gap'):
            assert run['merged']
            stages=[
                {'response':run['oldResponse'],'damping':W(.65),'blend':W(0.),'delta':run['oldDelta'],'rows':run['before']},
                {'response':run['response'],'damping':W(1.),'blend':run['blend'],'delta':run['delta'],'rows':run['after'],'merged':True}]
        else:
            assert kind in ('multi-merge','float-merge','pair-merge');stages=run['stages']
        rejected=False
        for i,stage in enumerate(stages):
            params=tuple(D(stage[k]) for k in ('response','damping','blend'))
            raw=stage['delta'];x=list(map(D,raw)) if vector=='pair' else [D(raw)]
            if vector=='float':x=list(map(F,x))
            if i:
                assert stage['merged']
                t=D(stage['rows'][0]['t'])
                s=merge(s,oldx,oldparams,params,t,vector)
                fixture.append('R '+' '.join([*map(W,params),W(t)]));counts['merges']+=1
            for row in stage['rows']:
                counts['nativeSamples']+=1
                if rejected:
                    counts['excludedAfterRejection']+=1
                    continue
                args=[*map(W,params),csv(raw),row['t']]
                try:
                    if not all(abs(y)<=1e100 for z in s[:3] for y in z):raise OverflowError('state domain')
                    s,done=advance(s,x,*params,D(row['t']),vector)
                except OverflowError:
                    # The production contract intentionally rejects nonfinite
                    # intermediate/normal-gate results. Keep the native rows.
                    fixture.append('X '+' '.join(args));counts['rejectedContexts']+=1
                    rejected=True;continue
                assert row['position']==(None if done else words(s[0],vector)),(kind,row,'position')
                assert row['velocity']==words(s[1],vector),(kind,row,'velocity')
                assert row['complete']==s[-1],(kind,row,'logical')
                fixture.append('A '+' '.join([*args,str(int(done)),str(int(s[-1])),csv(row['position']) if row['position'] is not None else '-',csv(row['velocity'])]))
                counts['matchedSamples']+=1;counts[kind]+=1
            oldx=x;oldparams=params
    return counts,'\n'.join(fixture)+'\n'
def main():
    d=json.loads((P/'receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2'
    for file,h in d['sourceSHA256'].items():assert hashlib.sha256((P/file).read_bytes()).hexdigest()==h
    bodies={}
    for b in d['staticRanges']:
        start,end=int(b['start'],16),int(b['end'],16)
        data=bytes.fromhex(b['bytes'])
        assert len(data)==end-start and len(b['instructions'])==len(data)//4
        assert b['uuid']=={'SwiftUICore':'A8FC6D2D-DFE9-3557-A734-7F2B231F8C97','DesignLibrary':'4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'}[b['module']]
        bodies.update({start+i:data[i:i+4].hex() for i in range(0,len(data),4)})
    # Exact native specialization and two-lane concrete arithmetic instructions.
    for address,word in EXPECTED.items():assert bodies[address]==word,hex(address)
    add=d['typedAdd'];assert not add['errors'] and len(add['rows'])==100
    assert add['uuid']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97' and add['designUUID']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
    sf=lambda x:struct.unpack('<f',bytes.fromhex(x))[0]
    sparse=0
    for row in add['rows']:
        a,b,z=(row[k] for k in ('lhs','rhs','out'))
        plus=row['target']==['DesignLibrary','0x240020758']
        assert row['target']==['DesignLibrary','0x240020758' if plus else '0x24002078c']
        assert row['dispatch']==['libswiftCore.dylib','0x19402da2c' if plus else '0x19402da54']
        assert struct.pack('<f',sf(a['scalar'])+sf(b['scalar']) if plus else sf(a['scalar'])-sf(b['scalar'])).hex()==z['scalar']
        for q in (a,b,z):assert all(x==0 for x in struct.unpack('<2d',bytes.fromhex(q['pair'])))
        # Only same-representation sparse cancellation is qualified; keys are
        # opaque and the independent +0x20 vector object is not interpreted.
        if not plus and a['entries'] and b['entries'] and a['entries'][0][1:]==b['entries'][0][1:]:
            assert not z['entries'];sparse+=1
    assert sparse>=1
    counts,fixture=replay(d)
    assert counts['contexts']==532 and counts['merges']==198
    import sys
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(fixture)
    else:assert (P/'replay.tsv').read_text()==fixture
    print(json.dumps(dict(counts),sort_keys=True),f'; 100 private scalar add/sub joins; {sparse} same-representation sparse cancellations')
EXPECTED={
    0x22da59b90: '40cc601e',
    0x22da59bac: '88460039',
    0x22da59bd4: '6acc611e',
    0x22da59c1c: 'c409621e',
    0x22da59c20: '84286f1e',
    0x22da59c24: '8508631e',
    0x22da59c28: '8c29651e',
    0x22da59c2c: '2508641e',
    0x22da59c30: '0d396c1e',
    0x22da59c34: '06086d1e',
    0x22da59c38: 'ae28661e',
    0x22da59c3c: 'c509621e',
    0x22da59c40: '8f28651e',
    0x22da59c44: '4a29631e',
    0x22da59c48: '40216b1e',
    0x22da59c4c: '84feff54',
    0x22da59d6c: 'e0096f1e',
    0x22da59d70: 'c1096e1e',
    0x22da59d78: '209c601e',
    0x22da59dbc: '0008601e',
    0x22da59dcc: '0020611e',
    0x22da59dd0: '01459f1a',
    0x2400207e4: '20396b1e',
    0x2400207e8: '41396c1e',
    0x23ffd3a20: '20296b1e',
    0x23ffd3a24: '41296c1e',
    0x22d26a3c0: '710a3fd7',
}
if __name__=='__main__':main()
