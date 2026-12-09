"""Replay original target observations; no captured output word is used as an
input to the recovered arithmetic. Owned attachment joins are not a claim of
independent native optical or system display composition."""
import argparse, collections, gzip, hashlib, importlib.util, json, math, struct, sys, tarfile
from fractions import Fraction
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-output-producer-v1'
OLD=E.parent/'native-output-boundary-v1'
def sha(x):return hashlib.sha256(x).hexdigest()
def j(x):return json.loads(x)
def f(x):return struct.unpack('<f',struct.pack('<I',x))[0]
def w(x):
    try:return struct.unpack('<I',struct.pack('<f',x))[0]
    except OverflowError:return 0x7f800000 if x>0 else 0xff800000
def ff(x):return f(w(x))
def d(x):return struct.unpack('<d',struct.pack('<Q',x&0xffffffffffffffff))[0]
def i32(x):return (x&0xffffffff)-((x&0x80000000)<<1)
def h(x):return struct.unpack('<H',struct.pack('<e',x))[0]
# Python 3.11/3.12 portability: exact dyadic product + sum, one binary64 rounding.
fma=getattr(math,'fma',lambda a,b,c:float(Fraction(a)*Fraction(b)+Fraction(c)))
def archive():
    manifest=j((E/'manifest.json').read_bytes());out={}
    for name,digest in manifest['archives'].items():
        p=E/name;assert sha(p.read_bytes())==digest,name
        with tarfile.open(p,'r:gz') as t:
            for member in t:
                assert member.isfile() and member.name not in out
                data=t.extractfile(member).read();m=manifest['files'][member.name]
                assert m=={'archive':name,'bytes':len(data),'sha256':sha(data)},member.name
                out[member.name]=data
    assert set(out)==set(manifest['files'])
    return out
def power_model(data):
    T={k:[int(x,16) for x in v] for k,*v in [s.split() for s in data.decode().splitlines()]}
    assert T['guard']==[0x7f7fffff,0x3f338000] and len(T['logTable'])==256 and len(T['expTable'])==128
    L=list(map(d,T['logTable']));p=list(map(d,T['logPolynomial']));q=list(map(d,T['expPolynomial']))
    def power(x,y):
        assert 0x00800000<=x<=0x7f7fffff and 0<y&0x7fffffff<0x7f800000
        if x==0x3f800000 or y==0x3f800000:return x
        t=(x-0x3f338000)&0xffffffff;i=(t>>16)&127;k=i32(t&0xff800000)
        z=f((x-k)&0xffffffff);r=fma(z,L[i*2],-1.);a=L[i*2+1]+(k>>16)
        poly=fma(fma(r,p[0],p[1]),r*r,fma(r,p[2],p[3]))
        v=min(d(T['clamp'][0]),max(d(T['clamp'][1]),f(y)*fma(poly,r,a)))
        n=math.floor(v+.5) if v>=0 else math.ceil(v-.5);u=v-n
        scale=d(T['expTable'][n&127]+(n<<45))
        return w(fma(fma(q[0],u,q[1])*u,scale,scale))
    return power
def old(name):return gzip.decompress((OLD/(name+'.bin.gz')).read_bytes())
def hexrows(data):return [tuple(int(x,16) for x in l.split()) for l in data.decode().splitlines()]
def run():
    a=archive()
    assert a['power/coeff1.txt']==a['power/coeff2.txt']
    power=power_model(a['power/coeff1.txt'])
    historical=[(x,0x4019999a,z) for x,z in struct.iter_unpack('<II',old('powf'))]
    fresh=[(*xy,z[0]) for xy,z in zip(hexrows(a['power/cases.txt']),hexrows(a['power/native.txt']),strict=True)]
    assert len(historical)==9968 and len(fresh)==101944
    assert hexrows(gzip.decompress((E/'power-replay.tsv.gz').read_bytes()))==historical+fresh
    for x,y,z in historical+fresh:assert power(x,y)==z,(x,y,z)
    sys.path.insert(0,str(ROOT/'native/environment'))
    from power_interval import transfer_base,fmul,matrix_words,P3
    for row,target,premul in zip(struct.iter_unpack('<I4d',old('public-cases')),struct.iter_unpack('<4I',old('public-resolved')),struct.iter_unpack('<4I',old('public-input')),strict=True):
        sp,*v=row;ws=list(map(w,v));rgb=ws[:3]
        if sp!=1:
            rgb=[fmul(x,0x3d9e8391) if (b:=transfer_base(x)) is None else power(b,0x4019999a)|(x&0x80000000) for x in rgb]
        if sp==2:rgb=matrix_words(rgb,P3)
        assert (*rgb,ws[3])==target
        assert (*[fmul(x,ws[3]) for x in rgb],ws[3])==premul
    def encode(x):
        s=x&0x80000000;v=f(x&0x7fffffff)
        if x&0x7fffffff<=0x3b4d2e1c:z=w(v*ff(12.92))
        else:z=w(ff(ff(1.055)*f(power(x&0x7fffffff,0x3ed55555)))-ff(.055))
        return z|s
    assert a['power/encode1.txt']==a['power/encode2.txt']
    en=hexrows(a['power/encode1.txt'])
    assert len(en)==16642
    assert [x[0] for x in en]==[x[0] for x in hexrows(a['power/encode-input.txt'])]
    for x,y in en:assert encode(x)==y,(x,y)
    assert a['power/matrix1.txt']==a['power/matrix2.txt']
    mi=hexrows(a['power/matrix-input.txt']);mo=hexrows(a['power/matrix1.txt'])
    assert len(mi)==len(mo)==8197
    M=list(zip(*mo[:3],strict=True))
    assert M==[(0x3f528a84,0x3e35d181,0x378db2b2),(0x3d081184,0x3f778017,0xb797943a),(0x3c8bdf25,0x3d94393b,0x3f6919e0)]
    def mat(x):
        r,g,b=map(f,x)
        return tuple(w(fma(f(m[2]),b,ff(fma(f(m[0]),r,ff(f(m[1])*g))))) for m in M)
    for x,y in zip(mi[5:],mo[5:],strict=True):assert mat(x)==y,(x,y)
    assert a['power/transfer1.txt']==a['power/transfer2.txt']
    ti=hexrows(a['power/transfer-input.txt']);to=hexrows(a['power/transfer1.txt'])
    assert len(ti)==len(to)==16643
    transfer_residual=0
    for (x,),rgb in zip(ti,to,strict=True):
        b=transfer_base(x);pred=fmul(x,0x3d9e8391) if b is None else power(b,0x4019999a)|(x&0x80000000)
        transfer_residual+=pred!=rgb[0]
    assert a['color1.tsv']==a['color2.tsv']
    modes=collections.Counter()
    for line in a['color1.tsv'].decode().splitlines():
        row=line.split('\t');modes[(row[3],row[5],row[6])]+=1
        r,g,b,alpha=map(f,(int(x,16) for x in row[4].split(':')))
        expect=16 if int(row[3])==3 or (alpha!=0 and any(x<0 or x>1 for x in (r,g,b))) else 8
        assert int(row[6])==expect,row
    assert sum(modes.values())==480
    assert a['public1.json']==a['public2.json']
    public={(v['p'],v['s'],v['j']):v for v in j(a['public1.json']) if 'p' in v}
    assert len(public)==24
    palettes=[[[.25,.5,.75,1],[.9,.2,.1,.625],[.17,.39,.93,.125],[.72,.11,.46,1]],[[.95,.04,.7,.5],[.05,.85,.2,1],[.2,.8,.15,.875],[.42,.17,.63,.25]]]
    for (p,s,i),v in public.items():
        ws=list(map(w,palettes[p-1][i]));rgb=ws[:3]
        if s!=1:
            rgb=[fmul(x,0x3d9e8391) if (b:=transfer_base(x)) is None else power(b,0x4019999a)|(x&0x80000000) for x in rgb]
        if s==2:rgb=matrix_words(rgb,P3)
        assert (*rgb,ws[3])==tuple(v['linear'])
        assert (*map(encode,rgb),ws[3])==tuple(v['encoded'])
    model_words=attachment_words=0
    for phase,seed in [('discovery',1),('heldout',2)]:
        cases=j(a[f'producer/cases{seed}.json'])
        for c in cases:
            p=f'producer/{phase}/{c["name"]}/';dest=c['destination'];source=c['sourceSpace']
            state=j(a[p+'window.json']);assert state['visible'] and not state['key'] and not state['main'] and not state['appActive']
            graph=j(a[p+'graph.json'])
            lanes=[v['backgroundColor'] for v in graph if v.get('backgroundColor') and v['path'] in ['0/0','0/1','0/2','0/3']]
            assert len(lanes)==4
            frame=a[p+'frame-1.bin']
            for i,lane in enumerate(lanes):
                v=public[seed,source,i]
                assert lane['space']=='kCGColorSpaceExtendedSRGB'
                assert tuple(map(w,lane['components']))==tuple(v['encoded'])
                converted=v['converted'][dest]
                want=tuple(h(ff(x*converted[3])) for x in converted[:3])+(h(converted[3]),)
                assert struct.unpack_from('<4H',frame,8*(8*160+20+40*i))==want,(p,i)
                model_words+=4;attachment_words+=4
            if c['windowSpace']==1:
                q=p.replace('-w1/','-w0/')
                assert frame==a[q+'frame-1.bin'] and a[p+'final.bin']==a[q+'final.bin']
    assert model_words==attachment_words==576
    spec=importlib.util.spec_from_file_location('old_boundary',ROOT/'native/output-boundary-v1/verify.py')
    b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)
    joins=collections.Counter();repeats=collections.Counter();encoded_words=0
    for c in j(a['mounted/cases.json']):
        pair=[]
        for run in ('run1','run2'):
            p=f'mounted/{run}/{c["name"]}/'
            raw=a[p+'final.bin'];pair.append(raw)
            events=j(a[p+'events.json']);state=j(a[p+'window.json'])
            assert state['visible'] and not state['key'] and not state['main'] and not state['appActive']
            assert [x['seq'] for x in events]==list(range(len(events))) and len({x['thread'] for x in events})==1
            assert events[0]['event']=='target' and events[0]['texture']['id']==1
            assert all(x['status']==4 for x in events if x['event']=='status')
            frame=-1;enc={};last={};final={}
            for x in events:
                kind=x['event'];eid=x.get('enc')
                if kind=='frame':frame=x['index']
                elif kind in ('render','compute','blit'):enc[eid]={'label':'','bind':{}}
                elif kind=='pipeline':enc[eid]['label']=x['label']
                elif kind=='texture':enc[eid]['bind'][(x['stage'],x['index'])]=x['texture']['id']
                elif kind in ('draw','indexed','dispatch'):
                    s=enc[eid];l=s['label'];slot=None;typ=None
                    if 'variable_blur_copy_base_mip_compute' in l:typ='capture-to-mip';slot=('compute',0)
                    elif 'Tghz' in l:typ='mip-to-glass';slot=('fragment',3)
                    elif 'Tcim' in l and 'ABsov' in l:typ='offscreen-to-target';slot=('fragment',3)
                    if typ:
                        joins[typ]+=1;t=s['bind'].get(slot,0)
                        if t in last:joins[typ+('-same' if last[t]==frame else '-prior')]+=1
                elif kind=='snapshot' and x['level']==0:
                    t=x['texture']['id'];last[t]=frame
                    if t==1:final[frame]=x['file']
            assert final.get(2) and a[p+final[2]]==raw
            samples=list(struct.iter_unpack('<4e',raw))
            for fmt in b.FORMATS:
                assert b''.join(b.encode(v,fmt) for v in samples)==a[p+'encoded/'+fmt+'.bin'],(p,fmt)
                encoded_words+=len(samples)*4
        n=sum(x!=y for x,y in zip(struct.iter_unpack('<4H',pair[0]),struct.iter_unpack('<4H',pair[1]),strict=True))
        repeats[f'style-{c["style"]}-differing-pixels']+=n
        repeats[f'style-{c["style"]}-exact-pairs']+=int(n==0)
    assert encoded_words==12902400
    sources={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in sorted((ROOT/'native/output-producer-v1').iterdir()) if p.is_file() and p.suffix in ('.swift','.py','.c')}
    for path in ('native/compositor-lineage-v1/Trace.m','native/compositor-lineage-v1/Trace.h','native/output-boundary-v1/Boundary.swift','native/output-boundary-v1/verify.py','native/environment/OwnedPow.c','native/environment/power_interval.py','evidence/qualification/native-output-boundary-v1/receipt.json','evidence/qualification/native-output-producer-v1/manifest.json','web/backdrop-feedback.mjs','rust/backdrop_feedback.rs'):
        sources[path]=sha((ROOT/path).read_bytes())
    return {'sources':sources,'target':'25F80 / Apple M2','rawFiles':len(a),'historicalPowerWords':len(historical),'freshPowerWords':len(fresh),'powerResiduals':0,'publicResolutionWords':24576,'publicPremultiplicationWords':24576,'publicResolutionResiduals':0,'inverseTransferWords':len(en),'inverseTransferResiduals':0,'linearP3MatrixHeldOutWords':(len(mi)-5)*3,'linearP3MatrixResiduals':0,'cgColorTransferWords':len(ti),'cgColorVsSwiftUIResiduals':transfer_residual,'imageRendererCases':480,'imageRendererSelectionResiduals':0,'originalDeclaredPaletteWords':192,'imageRendererModes':{'/'.join(k):v for k,v in sorted(modes.items())},'publicModelWords':model_words,'ownedAttachmentSampleWords':attachment_words,'ownedWindowSpacePairs':18,'ownedMountedRuns':36,'ownedFixedFormatWords':encoded_words,'ownedFixedFormatResiduals':0,'lineage':dict(joins),'repeatDiagnostics':dict(repeats)}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--record',action='store_true');args=p.parse_args()
    out=run();path=E/'receipt.json'
    if args.record:path.write_text(json.dumps(out,sort_keys=True,indent=2)+'\n')
    else:assert out==j(path.read_bytes())
    print(json.dumps(out,sort_keys=True))
