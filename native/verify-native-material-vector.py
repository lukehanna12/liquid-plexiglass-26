"""Independent native private sparse-vector arithmetic replay."""
import collections,hashlib,json,math,struct,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'evidence/qualification/native-material-vector'
D=lambda w:struct.unpack('<d',bytes.fromhex(w))[0]
S=lambda w:struct.unpack('<f',bytes.fromhex(w))[0]
W=lambda x:struct.pack('>d',x).hex()
L=lambda x:struct.pack('<d',x).hex()
F=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
FW=lambda x:struct.pack('<f',x).hex()
def entries(q):
    return {k:D(v) for _,k,v in q['entries']}
def fmt(m):
    return ','.join(str(k)+':'+W(v) for k,v in sorted(m.items())) or '-'
def main():
    d=json.loads((P/'receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2'
    for p,h in d['sourceSHA256'].items():assert hashlib.sha256((P/p).read_bytes()).hexdigest()==h
    for run in ('regular','clearHeldOut','scale','norm'):
        q=d[run];assert q['uuid']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97' and q['designUUID']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
        assert not q.get('errors',[])
    # Causal witness targets must match prior retained native dispatch.
    old=json.loads((P.parent/'native-spring-batch/receipt.json').read_text())
    for run in ('regular','clearHeldOut'):
        assert d[run]['targets']==old['typedAdd']['targets']
    base=json.loads((P.parent/'native-vector-dispatch/receipt.json').read_text())
    scale_body=next(b['bytes'] for b in base['staticRanges']['ranges'] if b['start']=='0x24002055c')
    counts=collections.Counter();rows=[]
    for run in ('regular','clearHeldOut'):
        for r in d[run]['rows']:
            a,b,z=[entries(r[k]) for k in ('lhs','rhs','out')]
            plus=r['dispatch'][1]=='0x19402da2c'
            assert r['target']==['DesignLibrary','0x240020758' if plus else '0x24002078c']
            assert r['dispatch']==['libswiftCore.dylib','0x19402da2c' if plus else '0x19402da54']
            assert FW(S(r['lhs']['scalar'])+S(r['rhs']['scalar']) if plus else S(r['lhs']['scalar'])-S(r['rhs']['scalar']))==r['out']['scalar']
            assert all(all(v==0 for v in struct.unpack('<2d',bytes.fromhex(r[k]['pair']))) for k in ('lhs','rhs','out'))
            result={k:(a.get(k,0.)+b.get(k,0.) if plus else a.get(k,0.)-b.get(k,0.)) for k in a.keys()|b.keys()}
            result={k:v for k,v in result.items() if v!=0.}
            assert fmt(result)==fmt(z)
            counts['addSub']+=1;counts['multiKey']+=max(len(a),len(b),len(z))>1
            counts['cancellations']+=len(result)<len(a.keys()|b.keys())
            rows.append('A '+' '.join([str(int(plus)),fmt(a),fmt(b),fmt(z)]))
    for r in d['scale']['rows']:
        assert r['target']['module']=='DesignLibrary' and r['target']['file']=='0x24002055c' and r['body']==scale_body
        a,b=r['before'],r['after'];k=D(r['scale']);assert k!=0.
        assert a['extent']==b['extent']
        assert [[i,L(D(v)*k)] for i,v in a['entries']]==b['entries']
        assert FW(S(a['scalar'])*F(k))==b['scalar']
        assert all(v==0 for v in struct.unpack('<2d',bytes.fromhex(a['pair'])))
        rows.append('S '+' '.join([W(k),fmt({i:D(v) for i,v in a['entries']}),fmt({i:D(v) for i,v in b['entries']})]))
        counts['scale']+=1
    pending=None;partial=None
    for r in d['norm']['rows']:
        if r['site']=='typednorm':pending=r['input']
        elif r['site']=='normsum':
            assert pending is not None
            scalar=S(pending['scalar']);pair=struct.unpack('<2d',bytes.fromhex(pending['pair']))
            values=[D(v) for _,v in pending['entries']]
            partial=F(scalar*scalar)
            for v in values:partial+=v*v
            partial+=pair[0]*pair[0]+pair[1]*pair[1]
            extra=D(r['extra']);assert extra>0.
            assert L(partial)==r['partial']
            total=partial+extra
        elif r['site']=='normreturn':
            assert pending is not None and partial is not None and L(total)==r['output']
            rows.append('N '+' '.join([W(scalar),','.join(map(W,pair)),','.join(map(W,values)) or '-',W(extra),W(partial),W(total)]))
            counts['norm']+=1;counts['sparseNorm']+=bool(values);pending=None;partial=None
    assert counts=={'addSub':178,'multiKey':172,'cancellations':10,'scale':80,'norm':30,'sparseNorm':26},counts
    # The extra object is an ordered collection of resolved HDR animatable
    # color components. Confirm actual dispatch and the two-level norm join.
    x=d['extra'];assert x['uuid']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA' and not x['errors']
    assert len(bytes.fromhex(x['body']))==0x23ffce4a4-0x23ffce210
    assert len(x['instructions'])*4==len(bytes.fromhex(x['body']))
    assert bytes.fromhex(x['body'])[0x23ffce444-0x23ffce210:0x23ffce448-0x23ffce210].hex()=='0829691e'
    for r in x['rows']:
        assert len(r['slots'])==len(r['components']) and r['slots']==sorted(r['slots'])
        partial=0.
        for component in r['components']:
            assert component['word']==component['operand'] and L(partial)==component['partialBefore']
            partial+=D(component['operand'])
        assert L(partial)==r['total']
        counts['extraAggregation']+=1
    dispatch=d['dispatch']
    assert dispatch['module']=='SwiftUICore' and dispatch['uuid']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
    assert dispatch['file']=='0x22d6d0c04' and 'Color.ResolvedHDR._Animatable.magnitudeSquared' in dispatch['symbol']
    for run in ('hdrNorm','hdrNormHeldOut'):
        h=d[run];assert h['uuid']==dispatch['uuid'] and h['designUUID']==x['uuid'] and not h['errors']
        assert h['instructions']==dispatch['instructions'] and len(bytes.fromhex(h['body']))==48
        assert h['body']=='8006402d0008201e00c0221e2108211e21c0221e820640fd42dc222e4278610e42d8707e4128611e2028601ec0035fd6'
        for r in h['rows']:
            if len(r['slots'])!=len(r['components']):
                counts['incompleteHDRJoin']+=1
                continue
            total=0.
            for c in r['components']:
                v=struct.unpack('<4f',bytes.fromhex(c['lanes']));q=[F(y*y) for y in v]
                n=((q[2]+q[3])+q[1])+q[0]
                assert all(y!=0 for y in v)
                assert L(n)==c['norm']==c['component']
                total+=n
                # Fifth lane is excluded from norm; it was not captured here.
                rows.append('H '+','.join(map(W,[*v,0.]))+' '+W(n))
                counts['hdrNorm']+=1
            assert L(total)==r['total']
    expected_bodies={
        '0x22d6d0bf0':'0040621e8102c03d2090804f8002803dc0035fd6',
        '0x22d6d18f4':'0040621e8102c03d2090804f8002803dc0035fd6',
        '0x22d6d1894':'001040bd211040bd0200c03d2300c03d42d4234e0201803d0020211e209c201e001100bdc0035fd6',
        '0x22d6d193c':'001040bd211040bd0200c03d2300c03d42d4234e0201803d0020211e209c201e001100bdc0035fd6',
        '0x22d6d0ae4':'2000c03d0100c03d00d4214e0000803d001040bd211040bd0020211e209c201e001000bdc0035fd6',
        '0x22d6d1964':'2000c03d0100c03d00d4214e0000803d001040bd211040bd0020211e209c201e001000bdc0035fd6',
        '0x22d6d0bc8':'001040bd211040bd0200c03d2300c03d42d4a34e0201803d0020211e209c201e001100bdc0035fd6',
        '0x22d6d198c':'001040bd211040bd0200c03d2300c03d42d4a34e0201803d0020211e209c201e001100bdc0035fd6',
        '0x22d6d1e24':'2000c03d0100c03d20d4a04e0000803d001040bd211040bd0020211e209c201e001000bdc0035fd6',
    }
    for run in ('hdrArithmetic','hdrArithmeticHeldOut'):
        h=d[run];assert h['uuid']==dispatch['uuid'] and not h['errors']
        assert h['ranges']==d['hdrArithmetic']['ranges']
        assert {b['start']:b['bytes'] for b in h['ranges']}==expected_bodies
        for b in h['ranges']:assert len(bytes.fromhex(b['bytes']))==int(b['end'],16)-int(b['start'],16)
        for r in h['rows']:
            a=struct.unpack('<5f',bytes.fromhex(r['lhs']))
            if r['op']=='scale':
                factor=D(r['factor']);z=[F(v*F(factor)) for v in a[:4]]+[a[4]]
                rows.append('K '+','.join(map(W,a))+' '+W(factor)+' '+','.join(map(W,z)))
            else:
                b=struct.unpack('<5f',bytes.fromhex(r['rhs']));sub=r['op']=='sub'
                z=[F(v-w if sub else v+w) for v,w in zip(a[:4],b[:4])]+[a[4] if a[4]>b[4] else b[4]]
                counts['distinctMetadata']+=a[4]!=b[4]
                rows.append('B '+str(int(sub))+' '+','.join(map(W,a))+' '+','.join(map(W,b))+' '+','.join(map(W,z)))
            assert struct.pack('<5f',*z).hex()==r['out']
            counts['hdr'+r['op'].capitalize()]+=1
    assert counts['extraAggregation']==44 and counts['hdrNorm']==72 and counts['incompleteHDRJoin']==4
    assert counts['hdrScale']==166 and counts['hdrAdd']==134 and counts['hdrSub']==60 and counts['distinctMetadata']==0
    expected='\n'.join(rows)+'\n'
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(expected)
    else:assert (P/'replay.tsv').read_text()==expected
    print(json.dumps(dict(counts),sort_keys=True))
if __name__=='__main__':main()
