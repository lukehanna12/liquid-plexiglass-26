"""Reproduce receipt integrity and the bounded native dispatch claim, not a live trace."""
import hashlib
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-vector-dispatch'
d=json.loads((P/'receipt.json').read_text())
for name, expected in d['sourceSHA256'].items():
    assert hashlib.sha256((P/name).read_bytes()).hexdigest()==expected
h=d['ownedHost']
assert hashlib.sha256((ROOT/h['path']).read_bytes()).hexdigest()==h['sha256']
assert [r['gray'] for r in d['runs']]==[.5,.75]
first=d['runs'][0]['bodies']
assert len(bytes.fromhex(first['0x22d269d00']))==56
assert len(bytes.fromhex(first['0x22d26a5a4']))==112
# Verify the live byte-level dispatch instruction and preceding slot load.
w=bytes.fromhex(first['0x22d269d00'])
assert w[28:32].hex()=='098d47f8' and w[40:44].hex()=='31093fd7'
for r in d['runs']:
    assert r['uuid']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
    assert r['site']=='0x22da5a2c8' and r['dispatchSite']=='0x22d269d28'
    assert r['bodies']==first and len(r['rows'])==8
    assert [x['file'] for x in r['rows']]==['0x22d12fcd0']+['0x22d26a5a4']*7
    assert all(x['module']=='SwiftUICore' for x in r['rows'])
    assert all('VTable.scale' in x['symbol'] for x in r['rows'][1:])
f=d['publicFloatProbe']
assert f['controls']==100000 and f['scaleDiscriminating']==f['matchesNarrow']==25009
assert f['normDiscriminating']==f['normMatchesNarrow']==99968
assert not any(f[k] for k in ['matchesWide','other','normMatchesWide','normOther'])
print('2 native runs; 16 same-call dispatch observations; public Float probe is not a joined payload proof.')
# Replay the typed scalar arithmetic and actual scale order, with bit identity.
import math
import struct
def f32(x):
    return struct.unpack('<f',struct.pack('<f',x))[0]
def raw32(x):
    return struct.pack('<f',x).hex()
def from32(x):
    return struct.unpack('<f',bytes.fromhex(x))[0]
def from64(x):
    return struct.unpack('<d',bytes.fromhex(x))[0]
ranges={r['start']:r for r in d['staticRanges']['ranges']}
assert d['staticRanges']['uuid']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
for r in ranges.values():
    assert len(bytes.fromhex(r['bytes']))==int(r['end'],16)-int(r['start'],16)
assert ranges['0x240025270']['bytes'][-32:]=='0041621e610a40bd2008201e600a00bd'
assert [r['gray'] for r in d['typedRuns']]==[.5,.75]
sites=['0x22da5a2c8','0x22da5a30c','0x22da5a350','0x22da5a39c','0x22da5a420']
factors=[1/600,1/300,-8*math.pi,(4*math.pi)**2,1/600]
fixture=[]
count=steps=0
for run in d['typedRuns']:
    assert run['uuid']==d['runs'][0]['uuid'] and run['designUUID']==d['staticRanges']['uuid']
    rows=run['rows']
    assert len(rows)==25 and [r['springSite'] for r in rows]==(sites[3:]+sites*5)[:25]
    for row in rows:
        assert row['target']['module']=='DesignLibrary' and row['target']['file']=='0x24002055c'
        assert row['body']==ranges['0x24002055c']['bytes']
        factor=from64(row['scale'])
        assert factor==factors[sites.index(row['springSite'])]
        before,after=row['before'],row['after']
        assert before['extent']==after['extent']==1 and not before['entries'] and not after['entries']
        assert from32(before['scalar'])!=0
        assert raw32(from32(before['scalar'])*f32(factor))==after['scalar']
        assert struct.pack('<2d',*(a*factor for a in struct.unpack('<2d',bytes.fromhex(before['pair'])))).hex()==after['pair']
        count+=1
    delta=from32(rows[0]['before']['scalar'])
    assert delta==run['gray']-1
    pos=0.
    acc=f32(delta*f32(factors[3]))
    vel=f32(acc*f32(factors[0]))
    for i in range(2,len(rows)-4,5):
        batch=rows[i:i+5]
        mid=f32(vel+f32(acc*f32(factors[0])))
        pos=f32(pos+f32(mid*f32(factors[1])))
        residual=f32(delta-pos)
        acc_new=f32(f32(mid*f32(factors[2]))+f32(residual*f32(factors[3])))
        expected=[acc,mid,mid,residual,acc_new]
        assert [raw32(x) for x in expected]==[r['before']['scalar'] for r in batch]
        acc=acc_new
        vel=f32(mid+f32(acc*f32(factors[4])))
        step=(i-2)//5
        fixture.append(f'{run["gray"]} {(step+1.5)/300:.17g} {struct.unpack("<I",struct.pack("<f",f32(1+pos)))[0]:08x}')
        steps+=1
assert count==50 and steps==8
assert (P/'scalar-recurrence.tsv').read_text()=='\n'.join(fixture)+'\n'
print('50 nonzero native scalar scale words and 8 complete iterations match bit-for-bit; pair and sparse controls remain inactive.')
