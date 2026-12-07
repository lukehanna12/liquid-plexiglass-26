"""Replay concrete owned material solver callbacks at retained call boundaries.
Private producer, general allocation, and frame scheduler are not inferred.
"""
import argparse,collections,gzip,hashlib,importlib.util,json,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-mixed-spring-v1'
spec=importlib.util.spec_from_file_location('material',ROOT/'native/verify-native-material-vector-v2.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
sha=lambda b:hashlib.sha256(b).hexdigest()
def value(q):return m.snapshot(q)
def v(q):return m.serialize(value(q))
def operands(o):return [v(o['lhs']),v(o['rhs'])]
def check(d):
    assert d['swiftUUID']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
    assert d['designUUID']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
    assert not d['errors'] and d['markers']==[10,11,12,20,21,22,30,31,32,40,41,42,50,51,52,99]
    c=collections.Counter(frames=len(d['frames']),mergeBoundaryEvents=len(d['merges']),descriptorWrites=len(d['descriptors']))
    for f in d['frames']:
        c['earlyFalse']+=f['early']==0;c['earlyTrue']+=f['early']==1
        for o in f['ops']:
            k=o['op'];c[k]+=1
            qs=[o[x] for x in ('lhs','rhs','out') if x in o] if k in ('add','sub') else ([o['before'],o['after']] if k=='scale' else [o['input']])
            states=list(map(value,qs))
            c['nonzeroPair']+=any(any(s[1]) for s in states)
            c['mixed']+=any(s[0]!=0 and s[2] and s[3] for s in states)
            c['twoTints']+=any(len(s[3])==2 for s in states)
            if k in ('add','sub'):
                assert m.serialize(m.combine(states[0],states[1],k=='sub'))==v(o['out'])
            elif k=='scale':
                assert m.serialize(m.scale(states[0],m.D(o['factor'])))==v(o['after'])
            elif k=='norm':
                q=o['input'];z=m.norm(states[0],[m.style.key(k) for _,k,_ in q['entries']],list(map(m.tint_key,q['extra']['keys'])))
                assert [struct.pack('<d',x).hex() for x in z]==[o['partial'],o['extraNorm'],o['total']]
            else:raise AssertionError(k)
        o=f['ops'];n=len(o)
        if n<13 or n%10!=3 or f['end']!='return' or [a['op'] for a in o[-3:]]!=['sub','norm','norm']:
            c['notCompleteTickAndGateFrames']+=1;continue
        for j in range(0,n-3,10):
            a=o[j:j+10]
            assert [z['op'] for z in a]==['scale','add','scale','add','scale','sub','scale','add','scale','add']
            assert [m.D(a[k]['factor']) for k in (0,2,8)]==[1/600,1/300,1/600]
            assert v(a[0]['after']) in operands(a[1])
            assert v(a[1]['out'])==v(a[2]['before'])
            assert v(a[2]['after']) in operands(a[3])
            assert v(a[1]['out'])==v(a[4]['before'])
            assert v(a[3]['out'])==v(a[5]['rhs'])
            assert v(a[5]['out'])==v(a[6]['before'])
            assert set(operands(a[7]))=={v(a[4]['after']),v(a[6]['after'])}
            assert v(a[7]['out'])==v(a[8]['before'])
            assert set(operands(a[9]))=={v(a[8]['after']),v(a[1]['out'])}
            if j:
                prev=o[j-10:j]
                assert v(a[0]['before'])==v(prev[7]['out'])
                assert v(prev[9]['out']) in operands(a[1])
                assert v(prev[3]['out']) in operands(a[3])
                assert v(prev[5]['lhs'])==v(a[5]['lhs'])
                c['interTickJoins']+=1
            c['fullTicks']+=1
        a=o[-13:-3]
        assert v(o[-3]['lhs'])==v(a[5]['lhs']) and v(o[-3]['rhs'])==v(a[3]['out'])
        assert v(o[-2]['input'])==v(a[9]['out']) and v(o[-1]['input'])==v(a[7]['out'])
        assert f['early']==0 and len(f['gates'])==1
        gate=f['gates'][0]
        assert gate['site']=='gate' and m.D(gate['d0'])==max(m.D(o[-2]['total']),m.D(o[-1]['total'])) and m.D(gate['d1'])==.0036 and m.D(gate['d0'])>.0036
        c['completeTickAndGateFrames']+=1
    return dict(c)
def main():
    p=argparse.ArgumentParser();p.add_argument('--capture',type=Path);a=p.parse_args()
    r=json.loads((P/'receipt.json').read_text())
    summary={}
    if a.capture:
        r['private']={}
        for f in ('Compound.swift','private_trace_initial.py','private_trace.py'):
            r['sources'][f]=sha((P/f).read_bytes())
    for mode,log in [('initial','private-discovery'),('targeted','private-held')]:
        if a.capture:
            lines=(a.capture/(log+'.log')).read_text().splitlines()
            d=json.loads(next(l.split(' ',1)[1] for l in lines if l.startswith('PASS24_TRACE ')))
            d['windowStates']=[l.split()[1:] for l in lines if l.startswith('WINDOW_STATE ')]
            data=json.dumps(d,separators=(',',':')).encode()
            f=P/('private-'+mode+'.json.gz');f.write_bytes(gzip.compress(data,mtime=0))
            r['private'][mode]={'path':f.name,'sha256':sha(f.read_bytes()),'rawSHA256':sha(data),'scope':'discovery; targeted capture repeats the same mounted input, not a held-out case'}
        b=r['private'][mode];raw=(P/b['path']).read_bytes();assert sha(raw)==b['sha256']
        data=gzip.decompress(raw);assert sha(data)==b['rawSHA256'];d=json.loads(data)
        summary[mode]=check(d)
    if a.capture:
        (P/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        (P/'private-summary.json').write_text(json.dumps(summary,indent=2)+'\n')
    else:assert summary==json.loads((P/'private-summary.json').read_text())
    print(json.dumps(summary,sort_keys=True))
if __name__=='__main__':main()
