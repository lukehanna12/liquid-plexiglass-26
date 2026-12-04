"""Independent exact native scalar spring, norm and response-blend replay."""
import hashlib
import json
import math
import struct
from collections import Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-spring-state'
d=json.loads((P/'receipt.json').read_text())
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def w(x):return struct.pack('<f',x).hex()
def dw(x):return struct.pack('<d',x).hex()
def df(x):return struct.unpack('<d',bytes.fromhex(x))[0]
def sf(x):return struct.unpack('<f',bytes.fromhex(x))[0]
def norm(x):return f(x*x)
for name,h in d['sourceSHA256'].items():
    assert hashlib.sha256((P/name).read_bytes()).hexdigest()==h
host=d['ownedHost']
assert hashlib.sha256((ROOT/host['path']).read_bytes()).hexdigest()==host['sha256']
assert d['target']=='macOS 26.5.1 / 25F80 / Apple M2'
bodies={}
for b in d['staticRanges']:
    start,end=int(b['start'],16),int(b['end'],16)
    data=bytes.fromhex(b['bytes'])
    assert len(data)==end-start and len(b['instructions'])==len(data)//4
    assert b['uuid']=={'SwiftUICore':'A8FC6D2D-DFE9-3557-A734-7F2B231F8C97','DesignLibrary':'4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'}[b['module']]
    bodies.update({start+i:data[i:i+4].hex() for i in range(0,len(data),4)})
# Exact target words: clamped smoothstep, stiffness cap, clock gap,
# typed scalar square/promote, inclusive magnitude comparisons, merge stores.
for address,word in {
    0x22da5a104:'0039601e',0x22da5a120:'60ac601e',
    0x22da5a124:'0308601e',0x22da5a128:'0028601e',
    0x22da5a134:'6008601e',0x22da5a138:'4038601e',
    0x22da5a13c:'2008601e',0x22da5a140:'a029601e',
    0x22da5a16c:'49cc611e',0x22da5a1a8:'cd000054',
    0x22da5a1b8:'0e29601e',0x22da5a590:'00030036',
    0x22da5a644:'009c681e',0x22da5a660:'cd030054',
    0x22da5a740:'6d050054',0x22da5a788:'0021691e',
    0x22da5a78c:'65040054',0x240025380:'0008201e',
    0x24002538c:'00c0221e',0x240020600:'0029601e',
    0x22da5b0c4:'886b28fc',0x22da5b0cc:'886b28fc',
    0x22da5b124:'0038691e',0x22da5b12c:'806b28fc',
    0x22da5b134:'886b28fc',0x22da5b164:'20008052',
}.items():assert bodies[address]==word,hex(address)
K=f((4*math.pi)**2);C=f(-8*math.pi);h=f(1/300);hh=f(1/600)
scalar_rows=[];frames=typed=returned=finished=0
assert [r['gray'] for r in d['normRuns']]==[.5,.75,.375,.875]
for run in d['normRuns']:
    assert not run['errors']
    assert run['uuid']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
    assert run['designUUID']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
    groups={}
    for row in run['rows']:
        g=groups.setdefault(row['frame'],{'inputs':{},'sums':{},'returns':{}})
        site=row['site']
        if site=='typednorm':g['inputs'][row['role']]=row['input']
        elif site=='normsum':g['sums'][row['role']]=row
        elif site=='normreturn':g['returns'][row['role']]=row
        else:g[site]=row
    delta=f(run['gray']-1);p=v=a=t=0.
    for index,g in groups.items():
        entry=g['entry']
        assert struct.unpack('<3d',bytes.fromhex(entry['params']))==(.5,1.,0.)
        time=df(entry['time'])
        assert time>=0 and time-t<=1 and g['early']['flag']==0
        while t<time:
            mid=f(v+f(a*hh))
            p=f(p+f(mid*h))
            a=f(f(mid*C)+f(f(delta-p)*K))
            v=f(mid+f(a*hh))
            t+=1/300
        expected={'norm1':v,'norm2':a,'tolerance':f(delta*f(.01)),'residual':f(delta-p)}
        assert set(g['inputs'])==set(g['sums'])
        for role,q in g['inputs'].items():
            assert q['scalar']==w(expected[role]),(run['gray'],index,role)
            assert not q['entries'] and all(x==0 for x in struct.unpack('<2d',bytes.fromhex(q['pair'])))
            s=g['sums'][role]
            assert s['partial']==dw(norm(expected[role])) and df(s['extra'])==0
            if role in g['returns']:
                assert g['returns'][role]['output']==s['partial']
                returned+=1
            typed+=1
        maxnorm=max(norm(v),norm(a))
        assert g['normgate']['max']==dw(maxnorm)
        assert g['normgate']['threshold']==dw(.0036)
        tolerance=norm(expected['tolerance']);residual=norm(expected['residual'])
        settled=maxnorm<=.0036 and (tolerance<=0 or residual<=tolerance)
        if maxnorm<=.0036:
            assert g['tolreturn']['threshold']==dw(tolerance)
            assert g['compare']['threshold']==dw(tolerance) and g['compare']['residual']==dw(residual)
            assert ('finish' in g)==settled and ('continue' in g)==(not settled)
        else:assert 'compare' not in g and 'finish' not in g
        finished+=settled;frames+=1
        scalar_rows.append(f"{run['gray']} {time:.17g} {struct.unpack('<I',struct.pack('<f',run['gray'] if settled else f(1+p)))[0]:08x} {int(settled)}")
    assert settled
assert (frames,typed,returned,finished)==(26,60,55,4),(frames,typed,returned,finished)
# The observed merge stores prior response minus new response, and writes
# the same animation time to the three clock fields. No inference of vector state.
merges=0
for key,rows in [('retarget',d['retarget']['rows']),('blend',d['blend']['rows'])]:
    pending=None
    for row in rows:
        site=row['site']
        if site=='merge':
            assert pending is None
            pending={'merge':row}
        elif pending is not None and site in ['lastTime','startTime','previous','blendDelta','blendStart','mergeTrue']:
            pending[site]=row
            if site=='mergeTrue':
                m=pending['merge'];params=struct.unpack('<3d',bytes.fromhex(m['params']))
                time=m['d0']
                assert all(pending[k]['d8']==time for k in ['lastTime','startTime','blendStart'])
                assert pending['blendDelta']['d9']==dw(params[0])
                prev=.5 if m['phase']==2 else .3
                if 'previous' in pending:assert pending['previous']['previousResponse']==dw(prev)
                assert pending['blendDelta']['d0']==dw(prev-params[0])
                merges+=1;pending=None
    assert pending is None
assert merges==52
# Native observed response and stiffness; the only two blended observations
# in the compact trace are not a full interpolation-domain qualification.
coeff_rows=[];blends=0
rows=d['blend']['rows']
for i,row in enumerate(rows):
    if row['site']=='blendInput':
        nxt=rows[i+1];assert nxt['site']=='blendOutput'
        response,delta,start,time,duration=map(df,[row['d13'],row['d1'],row['d0'],row['d8'],row['d15']])
        u=max(0,min(1,(time-start)/duration))
        effective=response+delta*(1-u*u*(3-(u+u)))
        assert nxt['d0']==dw(effective)
        omega=2*math.pi/effective
        k=min(omega*omega,44999.99999999999)
        coeff_rows.append(' '.join(map(str,[response,1.,duration,delta,start,time]))+' '+dw(effective)+' '+dw(k))
        blends+=1
    elif row['site']=='stiffness':
        response=df(row['d0']);omega=2*math.pi/response
        k=min(omega*omega,44999.99999999999)
        assert row['d2']==dw(44999.99999999999) and row['d9']==dw(k)
        coeff_rows.append(f'{response} 1.0 0.0 0.0 0.0 0.0 {dw(response)} {dw(k)}')
assert blends==2 and len(coeff_rows)==42
# Materialize only derived replay fixtures, or verify exact checked-in bytes.
if __name__=='__main__':
    import sys
    for name,rows in [('scalar-completion.tsv',scalar_rows),('spring-coefficients.tsv',coeff_rows)]:
        expected='\n'.join(rows)+'\n'
        if '--generate' in sys.argv:(P/name).write_text(expected)
        else:assert (P/name).read_text()==expected,name
    print(f'{frames} frames; {typed} native scalar norm operands, {returned} returned words, {finished} terminal branches; {merges} merge-store joins; {blends} response blends; {len(coeff_rows)-blends} stiffness observations.')
def fromword(x):return struct.unpack('<f',struct.pack('<I',int(x,16)))[0]
count=0
for row in (P/'scalar-boundaries.tsv').read_text().splitlines():
    d0,p,v,a,e=row.split()
    d0,p,v,a=map(fromword,(d0,p,v,a))
    gate=max(norm(v),norm(a))<=.0036
    tol=norm(f(d0*f(.01)))
    assert int(gate and (tol<=0 or norm(f(d0-p))<=tol))==int(e)
    count+=1
assert count==d['independentArithmetic']['cases']==4102
print(f'{count} independent native-CPU scalar gate controls reproduce exactly.')
