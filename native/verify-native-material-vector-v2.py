"""Pass 23: independent replay of concrete mixed operands, not a table allocator."""
import argparse, collections, gzip, hashlib, importlib.util, json, math, struct, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-material-vector-v2'
def load(name,path):
    spec=importlib.util.spec_from_file_location(name,path)
    m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
hdr=load('hdr',ROOT/'native/verify-native-hdr-producer.py')
style=load('style',ROOT/'native/verify-native-style-keys.py')
sys.path.insert(0,str(ROOT/'native/environment'))
from power_interval import hdr_range, key as rational, matrix_words, LMS, rounded_power, fmul
sha=lambda b:hashlib.sha256(b).hexdigest()
D=lambda x:struct.unpack('<d',bytes.fromhex(x))[0]
S=lambda x:struct.unpack('<f',bytes.fromhex(x))[0]
W=lambda x:struct.pack('>d',x).hex()
F=hdr.F
V=hdr.V
H=lambda x:struct.pack('<5f',*x).hex()
pair=lambda q:struct.unpack('<2d',bytes.fromhex(q['pair']))
def tint_key(k):
    # Never infer meaning or compare raw addresses across captures.
    if set(k)=={'word'}:
        n=int.from_bytes(bytes.fromhex(k['word']),'little')
        assert 0<=n<65536 and len(k['word'])==16
        return n
    assert set(k)=={'opaque'} and isinstance(k['opaque'],int) and k['opaque']>=0
    return k['opaque']+65536
def slot_check(extent,slots):
    assert 0<extent<=1024 and extent&(extent-1)==0
    assert slots==sorted(set(slots)) and all(0<=i<extent for i in slots)
def snapshot(q):
    slot_check(q['extent'],[x[0] for x in q['entries']])
    a={style.key(k):D(v) for _,k,v in q['entries']}
    assert len(a)==len(q['entries']) and all(math.isfinite(v) and v!=0 for v in a.values())
    e=q['extra'];slot_check(e['extent'],e['slots']);ids=list(map(tint_key,e['keys']))
    assert len(ids)==len(set(ids))==len(e['slots'])
    if 'values' not in e:return None
    b=dict(zip(ids,map(V,e['values'])))
    assert len(b)==len(ids) and all(math.isfinite(v) for color in b.values() for v in color)
    assert math.isfinite(S(q['scalar'])) and all(map(math.isfinite,pair(q)))
    return S(q['scalar']),pair(q),a,b
def serialize(v):
    scalar,p,a,b=v
    return '|'.join([W(scalar),','.join(map(W,p)),','.join(k+':'+W(x) for k,x in sorted(a.items())) or '-',
        ','.join(str(k)+':'+''.join(map(W,x)) for k,x in sorted(b.items())) or '-'])
def color_norm(v):
    a=[F(x*x) for x in v[:4]]
    return ((a[2]+a[3])+a[1])+a[0]
def norm(v,styles,tints):
    scalar,p,a,b=v
    partial=F(scalar*scalar)
    for k in styles:partial+=a[k]*a[k]
    partial+=p[0]*p[0]+p[1]*p[1]
    extra=0.
    for k in tints:extra+=color_norm(b[k])
    return partial,extra,partial+extra
def combine(a,b,sub):
    s,p,k,t=a;u,q,l,z=b
    op=lambda x,y:x-y if sub else x+y
    keys={i:op(k.get(i,0.),l.get(i,0.)) for i in k.keys()|l.keys()}
    keys={i:x for i,x in keys.items() if x!=0.}
    tints=dict(t)
    for i,y in z.items():
        x=t.get(i,(0.,)*5)
        tints[i]=tuple(F(op(j,k)) for j,k in zip(x[:4],y[:4]))+(x[4] if x[4]>y[4] else y[4],)
    return F(op(s,u)),tuple(op(x,y) for x,y in zip(p,q)),keys,tints
def scale(a,f):
    s,p,k,t=a
    return F(s*F(f)),tuple(x*f for x in p),{i:x*f for i,x in k.items()},{
        i:tuple(F(x*F(f)) for x in v[:4])+(v[4],) for i,v in t.items()}
def verify_source(path,expected):
    # A future additive runtime review must retain the exact qualified bytes.
    current=ROOT/path
    if current.is_file() and sha(current.read_bytes())==expected:return
    baseline=json.loads((ROOT/'evidence/release-baseline.json').read_text())
    for records in baseline.values():
        if not isinstance(records,list):continue
        for record in records:
            if not isinstance(record,dict) or record.get('path')!=path:continue
            for field,blob in [('baselineSource','priorGitBlob'),('reviewedSource','gitBlob')]:
                if field not in record or blob not in record:continue
                data=(ROOT/record[field]).read_bytes()
                if sha(data)!=expected:continue
                assert hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()==record[blob]
                return
    raise AssertionError(('qualified source unavailable',path,expected))
def main():
    parser=argparse.ArgumentParser();parser.add_argument('--generate',action='store_true');args=parser.parse_args()
    receipt=json.loads((P/'receipt.json').read_text())
    assert receipt['target']=='25F80 / Apple M2 / G14G'
    for n,h in receipt['sources'].items():assert sha((P/n).read_bytes())==h
    for n,h in receipt['retained'].items():assert sha((ROOT/n).read_bytes())==h
    for name,n in [('physical-baseline',56),('physical-strengthening',73)]:
        x=receipt['physical'][name];b=(P/x['path']).read_bytes();assert sha(b)==x['sha256']
        d=json.loads(b);assert d['native'] and d['adapter']['vendor']=='apple' and not d['adapter']['isFallbackAdapter']
        assert d['stats']['frames']==n and d['stats']['words']==n*4096 and not d['residuals']
        for f,h in d['sourceSHA256'].items():verify_source(f,h)
    for name in ('reducer','optics','backdrop'):
        x=receipt['physical']['physical-feedback-'+name];b=(P/x['path']).read_bytes();assert sha(b)==x['sha256']
        d=json.loads(b);assert d['adapter']['vendor']=='apple' and not d['adapter']['isFallbackAdapter']
        if name=='reducer':assert d['words']==4096 and d['residuals']==[]
        else:
            frames=12 if name=='optics' else 4
            assert d['frames']==d['changed']==frames and d['channels']==frames*384
            assert 0<=d['maxAbsoluteError']<=2e-4
        for f,h in d['sourceSHA256'].items():verify_source(f,h)
    x=receipt['physical']['physical-time-scheduling'];b=(P/x['path']).read_bytes();assert sha(b)==x['sha256']
    d=json.loads(b);assert d['native'] and d['adapter']['vendor']=='apple' and not d['adapter']['isFallbackAdapter']
    assert d['counts']=={'N':448,'S':12762,'R':384,'A':8123,'T':171,'V':2161,'Q':148,'W':1404,'D':680}
    assert d['rows']==4431 and d['words']==35448 and d['residuals']==[]
    for field,path in [('fixtureSHA256','evidence/qualification/native-time-scheduling-v1/replay.tsv'),('reducerSHA256','web/backdrop-feedback.mjs'),('shaderSHA256','web/native-compositor.wgsl')]:
        verify_source(path,d[field])
    counts={};rows=[]
    for name,r in receipt['batches'].items():
        raw=(P/r['path']).read_bytes();assert sha(raw)==r['sha256']
        data=gzip.decompress(raw);assert sha(data)==r['rawSHA256']
        d=json.loads(data);assert not d['errors'] and d['extraStride']==20
        assert d['swiftUUID']=='A8FC6D2D-DFE9-3557-A734-7F2B231F8C97'
        assert d['designUUID']=='4A4E8FA7-6AC3-3D6B-B377-FD39089726BA'
        expected=[10,11,12,20,21,22,30,31,32,40,41,42,50,51,52,99]
        assert d['markers']==expected[:len(d['markers'])]
        assert (d['markers']==expected)==r.get('complete',True)
        assert [int(x[0]) for x in d['windowStates']]==[0,*d['markers']]
        assert all(len(x)==6 for x in d['windowStates'])
        # Observations remain valid as arithmetic even when the window is occluded.
        c=collections.Counter();slots=collections.defaultdict(set);metadata=set();keys=set()
        prior_get=collections.defaultdict(set);prior_payload=collections.defaultdict(set);extra_by_phase=collections.defaultdict(list);tint_slots=collections.defaultdict(set)
        for r in d['rows']:
            kind=r['kind'];phase=r['phase'];c['observed:'+kind]+=1
            if kind in ('get','set'):
                a,b=V(r['input']),V(r['output'])
                if kind=='get':
                    x=hdr.encode([*a[:4],None if math.isnan(a[4]) else a[4]])
                    assert all(abs(u-v)/max(1.,abs(v))<=2e-7 for u,v in zip(x,b))
                    c['getterExactFields']+=sum(hdr.W(u)==hdr.W(v) for u,v in zip(x,b))
                    rgb=list(struct.unpack('<4I',bytes.fromhex(r['input'])[:16]))
                    bounds=hdr_range([(w,w) for w in rgb[:3]],rgb[3])
                    out=list(struct.unpack('<5I',bytes.fromhex(r['output'])))
                    assert all(rational(lo)<=rational(v)<=rational(hi) for v,(lo,hi) in zip(out,bounds))
                    assert out[3]==fmul(rgb[3],0x43000000)
                    assert hdr.W(b[4])==hdr.W(0. if math.isnan(a[4]) else a[4])
                    prior_get[phase].add(r['output'])
                    rows.append('G '+' '.join([','.join(map(W,a[:4])), '-' if math.isnan(a[4]) else W(a[4]),','.join(map(W,b))]))
                else:
                    out=hdr.decode(a)
                    assert all(hdr.W(u)==hdr.W(v) for u,v in zip(out[:4],b[:4]))
                    assert (out[4] is None and math.isnan(b[4])) or hdr.W(out[4])==hdr.W(b[4])
                    c['setterExactFields']+=5
                    c['samePhasePriorPayloadToSetter']+=r['input'] in prior_payload[phase]
                    rows.append('D '+' '.join([','.join(map(W,a)),','.join(map(W,b[:4])),'-' if math.isnan(b[4]) else W(b[4])]))
                continue
            if kind=='extra':
                q=r['table'];slot_check(q['extent'],q['slots'])
                components=r['components']
                if len(components)!=len(q['slots']) or any(x.get('payload')!=x['storage'] or x.get('norm')!=x['operand'] or x.get('key')!=k for x,k in zip(components,q['keys'])):
                    c['incompleteExtra']+=1;continue
                assert [x['slot'] for x in components]==q['slots']
                total=0.
                for x in components:
                    assert x['stride']==20 and hdr.W(V(x['storage'])[4])==hdr.W(V(x['payload'])[4])
                    assert struct.pack('<d',color_norm(V(x['payload']))).hex()==x['norm']
                    total+=D(x['norm'])
                assert struct.pack('<d',total).hex()==r['total']
                extra_by_phase[phase].append((q['identity'],q['slots'],q['keys'],[x['payload'] for x in components],r['total']))
                c['extraComplete']+=1;c['extraComponents']+=len(components)
                c['multiExtra']+=len(components)>1
                continue
            qs=[r[k] for k in ('lhs','rhs','out')] if kind=='add' else [r[k] for k in ('before','after')] if kind=='scale' else [r['input']]
            for q in qs:
                for i,k,v in q['entries']:slots[style.key(k)].add((q['extent'],i))
                keys.update(map(tint_key,q['extra']['keys']))
                for slot,k in zip(q['extra']['slots'],q['extra']['keys']):tint_slots[tint_key(k)].add((q['extra']['extent'],slot))
                if 'values' in q['extra']:
                    metadata.update(V(v)[4] for v in q['extra']['values'])
                    c['samePhaseGetterToPayload']+=sum(v in prior_get[phase] for v in q['extra']['values'])
                    prior_payload[phase].update(q['extra']['values'])
            states=[snapshot(q) for q in qs]
            if None in states:c['incompleteVector']+=1;continue
            c['nonzeroPair']+=any(any(x[1]) for x in states)
            c['negativeZeroPair']+=any(any(x==0 and math.copysign(1,x)<0 for x in state[1]) for state in states)
            c['multiExtraVector']+=any(len(x[3])>1 for x in states)
            if kind=='add':
                a,b,z=states;sub=r['subtract']
                if 'nestedHDR' in r:
                    expected={}
                    for k in a[3].keys()|b[3].keys():
                        expected[k]=(H(a[3].get(k,(0.,)*5)),H(b[3].get(k,(0.,)*5)),H(z[3][k]))
                    witnessed=set()
                    for n in r['nestedHDR']:
                        x,y,o=V(n['lhs']),V(n['rhs']),V(n['out'])
                        assert n['op']==('sub' if sub else 'add')
                        assert H(tuple(F(j-k if sub else j+k) for j,k in zip(x[:4],y[:4]))+(x[4] if x[4]>y[4] else y[4],))==n['out']
                        matched=[k for k,v in expected.items() if v==(n['lhs'],n['rhs'],n['out'])]
                        if len(matched)==1:witnessed.add(matched[0]);c['uniqueNestedAddJoin']+=1
                        elif matched:c['ambiguousNestedAddJoin']+=1
                        else:c['nestedAddUnjoined']+=1
                    c['completeUniqueNestedAdd']+=witnessed==set(expected)
                assert serialize(combine(a,b,sub))==serialize(z),(name,phase,kind)
                c['differentMetadata']+=any(k in b[3] and x[4]!=b[3][k][4] for k,x in a[3].items())
                c['sparseCancellation']+=len(z[2])<len(a[2].keys()|b[2].keys())
                c['retainedZeroTint']+=any(all(v==0 for v in x[:4]) and x[4]>0 for x in z[3].values())
                rows.append('A '+str(int(sub))+' '+serialize(a)+' '+serialize(b)+' '+serialize(z))
            elif kind=='scale':
                a,z=states;factor=D(r['factor']);assert factor!=0.
                if 'nestedHDR' in r:
                    expected={k:(H(v),H(z[3][k])) for k,v in a[3].items()}
                    witnessed=set()
                    for n in r['nestedHDR']:
                        x=V(n['lhs']);assert n['op']=='scale' and n['factor']==r['factor']
                        assert H(tuple(F(v*F(factor)) for v in x[:4])+(x[4],))==n['out']
                        matched=[k for k,v in expected.items() if v==(n['lhs'],n['out'])]
                        if len(matched)==1:witnessed.add(matched[0]);c['uniqueNestedScaleJoin']+=1
                        elif matched:c['ambiguousNestedScaleJoin']+=1
                        else:c['nestedScaleUnjoined']+=1
                    c['completeUniqueNestedScale']+=witnessed==set(expected)
                assert serialize(scale(a,factor))==serialize(z),(name,phase,kind)
                assert qs[0]['extent']==qs[1]['extent']
                assert [x[:2] for x in qs[0]['entries']]==[x[:2] for x in qs[1]['entries']]
                rows.append('S '+W(factor)+' '+serialize(a)+' '+serialize(z))
            elif kind=='norm':
                a=states[0];q=qs[0];e=q['extra'];styles=[style.key(k) for _,k,_ in q['entries']];tints=list(map(tint_key,e['keys']))
                partial,extra,total=norm(a,styles,tints)
                assert [struct.pack('<d',x).hex() for x in (partial,extra,total)]==[r['partial'],r['extraNorm'],r['total']]
                c['joinedExtraNorm']+=(e['identity'],e['slots'],e['keys'],e['values'],r['extraNorm']) in extra_by_phase[phase]
                c['mixedNonzero']+=partial!=0 and extra!=0 and bool(a[2]) and a[0]!=0
                rows.append('N '+serialize(a)+' '+(','.join(styles) or '-')+' '+(','.join(map(str,tints)) or '-')+' '+W(partial)+' '+W(total))
            else:raise ValueError(kind)
            c['qualified:'+kind]+=1
        c['styleKeys']=len(slots);c['variableSlotKeys']=sum(len(v)>1 for v in slots.values());c['tintLabels']=len(keys);c['variableTintSlotKeys']=sum(len(v)>1 for v in tint_slots.values())
        counts[name]={'counts':dict(sorted(c.items())),'metadata':sorted(metadata)}
    out='\n'.join(rows)+'\n';report=json.dumps(counts,indent=2,sort_keys=True)+'\n'
    if args.generate:(P/'replay.tsv').write_text(out);(P/'summary.json').write_text(report)
    else:assert (P/'replay.tsv').read_text()==out and (P/'summary.json').read_text()==report
    print(report)
if __name__=='__main__':main()
