"""Independent source-to-explicit-format verification. Captured target output
is never used to predict its own input. Existing optical producer controls
are regenerated from original scene operands; public color primitives are
independently observed and mathematically enclosed."""
import argparse,bisect,collections,gzip,hashlib,json,math,struct,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-output-boundary-v1'
sys.path[:0]=[str(ROOT/'native/spatial-frame-v1'),str(ROOT/'native/environment')]
from power_interval import transfer_base,fmul,matrix_words,P3,rounded_power,color_range,key
# spatial_replay imports a sibling 'cases'; import our own file by explicit path.
import importlib.util
spec=importlib.util.spec_from_file_location('output_boundary_cases',Path(__file__).with_name('cases.py'))
cases=importlib.util.module_from_spec(spec);spec.loader.exec_module(cases)
from spatial_replay import generate,predict,expected,raw
FORMATS=('rgba16Float','bgra8Unorm','bgra8Unorm_sRGB','bgra10XR','bgra10XR_sRGB')
sha=lambda b:hashlib.sha256(b).hexdigest()
def jread(p):return json.loads((ROOT/p).read_text())
xr=jread('evidence/qualification/native-xr-frontier/witness.json')['formats']['bgra10XR_sRGB']['thresholds']
s8=jread('evidence/qualification/native-bgra8-output-frontier/witness.json')['thresholds']
def hval(w):return struct.unpack('<e',struct.pack('<H',w))[0]
def fval(w):return struct.unpack('<f',struct.pack('<I',w))[0]
def fword(x):return struct.unpack('<I',struct.pack('<f',x))[0]
def hword(v):
    try:return struct.unpack('<H',struct.pack('<e',v))[0]
    except OverflowError:return 0xfc00 if v<0 else 0x7c00
def tz(v):
    h=hword(v)
    return h-1 if abs(hval(h))>abs(v) else h
def clamp(x,lo,hi):return min(hi,max(lo,x))
def encode(v,fmt):
    if fmt==FORMATS[0]:return struct.pack('<4H',*(tz(x) for x in v))
    b=[v[2],v[1],v[0],v[3]]
    if fmt in FORMATS[1:3]:
        out=[]
        for i,x in enumerate(b):
            if fmt==FORMATS[2] and i!=3:out.append(0 if fword(x)>>31 else bisect.bisect_right(s8,fword(x)))
            else:out.append(clamp(round(255*x),0,255))
        return bytes(out)
    b[3]=clamp(b[3],0,1)
    codes=[]
    for i,x in enumerate(b):
        h=hword(x)
        if fmt==FORMATS[4] and i!=3:
            c=bisect.bisect_right(xr,h&0x7fff)
            code=384-c if h>>15 else 384+c
        else:
            v=hval(h)
            code=(0 if v<0 else 1023) if math.isinf(v) else round(384+510*v)
        codes.append(clamp(code,0,1023)<<6)
    return struct.pack('<4H',*codes)
def words(data,fmt):return struct.iter_unpack('<4e' if fmt=='rgba16Float' else '<4f',data)
def dump(x):return json.dumps(x,indent=2,sort_keys=True)+'\n'
def main():
    p=argparse.ArgumentParser();p.add_argument('--capture',type=Path);a=p.parse_args();scratch=a.capture
    if scratch:E.mkdir(parents=True,exist_ok=True)
    hashes={}
    def blob(name,data=None):
        path=E/(name+'.bin.gz')
        if scratch:
            assert data is not None
            path.write_bytes(gzip.compress(data,mtime=0))
        b=gzip.decompress(path.read_bytes())
        if data is not None:assert b==data,name
        hashes[name]={'sha256':sha(b),'archiveSHA256':sha(path.read_bytes()),'bytes':len(b)}
        return b
    cs,ms,src=generate();mips={m['name']:m for m in ms}
    stage_words=0;opt=[]
    for c in cs:
        ex=expected(c,mips,src);stage_words+=sum(map(len,ex))
        for i,v in enumerate(ex):
            b=raw(v)
            if scratch:
                assert (scratch/'run1'/c['name']/f'stage-{i}.bin').read_bytes()==b
                assert (scratch/'run2'/c['name']/f'stage-{i}.bin').read_bytes()==b
        opt.append(raw(ex[-1]))
    opt=blob('optical-input',b''.join(opt))
    half=blob('half-input',b''.join(struct.pack('<4H',*r) for r in cases.half_words()))
    f32=blob('float32-input',b''.join(struct.pack('<4I',*r) for r in cases.float32_words()))
    rows=cases.public_cases()
    # Public input cases independently regenerated; two direct owned captures.
    def synthetic(n):
        if not scratch:return None
        x=(scratch/'syn5'/n).read_bytes()
        assert x==(scratch/'syn6'/n).read_bytes(),n
        return x
    resolved=blob('public-resolved',synthetic('resolved.bin'))
    premul=blob('public-input',synthetic('premultiplied.bin'))
    inp=b''.join(struct.pack('<I4d',r[0],*r[1:]) for r in rows)
    if scratch:assert (scratch/'public.txt').read_text()==''.join(str(r[0])+' '+' '.join(map(cases.word,r[1:]))+'\n' for r in rows)
    # Python binary64 pow used in stimulus construction can differ by a
    # last bit between system libm implementations. Retain the exact
    # target-capture Double operands and require independently regenerated
    # public stimuli to have identical Float32 input words. This is not a
    # relaxation of any native output or arithmetic comparison.
    inp=blob('public-cases',inp if scratch else None)
    captured=list(struct.iter_unpack('<I4d',inp))
    assert len(captured)==len(rows)
    for a,b in zip(rows,captured,strict=True):
        assert a[0]==b[0] and tuple(map(fword,a[1:]))==tuple(map(fword,b[1:]))
    rows=captured
    # Independently measured positive libm powf primitive inputs.
    keys=sorted({b for sp,*v in rows if sp!=1 for x in v[:3] if (b:=transfer_base(fword(x))) is not None})
    if scratch:
        assert (scratch/'pow-input.txt').read_text()==''.join(f'{b:08x} 4019999a\n' for b in keys)
        a1=(scratch/'pow1.txt').read_text();assert a1==(scratch/'pow2.txt').read_text()
        values=[int(v,16) for v in a1.split()];assert len(values)==len(keys)
        powbytes=b''.join(struct.pack('<II',k,v) for k,v in zip(keys,values))
    else:powbytes=None
    powdata=blob('powf',powbytes);powtable=dict(struct.iter_unpack('<II',powdata));assert list(powtable)==keys
    mathwords={k:rounded_power(k,0x4019999a) for k in keys}
    assert all(abs(v-mathwords[k])<=1 for k,v in powtable.items())
    def resolve(sp,ws,table):
        rgb=ws[:3]
        if sp!=1:
            rgb=[fmul(w,0x3d9e8391) if (b:=transfer_base(w)) is None else table[b]|(w&0x80000000) for w in rgb]
        if sp==2:rgb=matrix_words(rgb,P3)
        return rgb+[ws[3]]
    stats=collections.Counter();max_abs=0.;near_abs=0.;near_rel=0.;residuals=[]
    for i,(row,target,pix) in enumerate(zip(rows,struct.iter_unpack('<4I',resolved),struct.iter_unpack('<4I',premul),strict=True)):
        sp,*v=row;ws=[fword(x) for x in v]
        pred=resolve(sp,ws,powtable);assert pred==list(target),(i,pred,target)
        pp=[fmul(w,pred[3]) for w in pred[:3]]+[pred[3]];assert pp==list(pix),(i,pp,pix)
        mathp=resolve(sp,ws,mathwords)
        for k,(x,y) in enumerate(zip(mathp,target)):
            stats['resolvedWords']+=1
            if x!=y:
                stats['mathematicalResiduals']+=1
                err=abs(fval(x)-fval(y));max_abs=max(max_abs,err)
                residuals.append([i,k,x,y])
            if i>=4096 and k==0:
                stats['cancellationRows']+=1
                if abs(fval(y))<=2**-19:stats['nearZeroRows']+=1
                err=abs(fval(x)-fval(y));near_abs=max(near_abs,err)
                if y&0x7fffffff:near_rel=max(near_rel,err/abs(fval(y)))
        # Exact rational directed, conditional one-adjacent-word primitive envelope.
        # Every measured primitive is in the envelope, including signed cancellation.
        if sp==2 and i>=4096:
            rng=color_range(sp,ws)
            assert all(key(lo)<=key(w)<=key(hi) for w,(lo,hi) in zip(target[:3],rng)),i
    residual_bytes=b''.join(struct.pack('<4I',*v) for v in residuals)
    blob('color-math-residuals',residual_bytes)
    groups={'optical':(opt,'rgba16Float'),'half':(half,'rgba16Float'),'float32':(f32,'rgba32Float'),'public':(premul,'rgba32Float')}
    summary={}
    for name,(source,sfmt) in groups.items():
        n=len(source)//(8 if sfmt=='rgba16Float' else 16)
        summary[name]={'sourceFormat':sfmt,'pixels':n,'formats':{}}
        for fmt in FORMATS:
            native=None
            if scratch:
                if name=='optical':
                    parts=[]
                    for c in cs:
                        x=(scratch/'run1'/c['name']/(fmt+'.bin')).read_bytes()
                        assert x==(scratch/'run2'/c['name']/(fmt+'.bin')).read_bytes()
                        parts.append(x)
                    native=b''.join(parts)
                else:native=synthetic(name+'/'+fmt+'.bin')
            b=blob(name+'-'+fmt,native)
            want=b''.join(encode(v,fmt) for v in words(source,sfmt))
            assert b==want,(name,fmt)
            summary[name]['formats'][fmt]={'words':n*4,'residuals':0,'sha256':sha(b)}
    # Verify the source-bound old XR/BGRA8 witnesses and preserve all prior scope.
    paths=['native/output-boundary-v1/'+f for f in ('Boundary.swift','Synthetic.swift','prepare.py','cases.py','verify.py')]+['native/spatial-frame-v1/Probe.swift','native/spatial-frame-v1/spatial_replay.py','native/environment/OwnedPow.c','native/environment/power_interval.py','evidence/qualification/native-spatial-frame-v1/receipt.json','evidence/qualification/native-xr-frontier/witness.json','evidence/qualification/native-bgra8-output-frontier/witness.json']
    r={'target':'25F80 / Apple M2 / G14G','replicates':2,'originalOpticalCases':len(cs),'opticalStageWords':stage_words,
       'groups':summary,'totalOutputWords':sum(x['pixels']*4*len(FORMATS) for x in summary.values()),'hashes':hashes,
       'publicColor':{**dict(stats),'nativeResolvedResiduals':0,'explicitPremultiplicationResiduals':0,'powfPrimitives':len(keys),'powfMathematicalResiduals':sum(v!=mathwords[k] for k,v in powtable.items()),'maxMathematicalAbsoluteResidual':max_abs,'maxCancellationAbsoluteResidual':near_abs,'maxNonzeroCancellationRelativeResidual':near_rel},
       'sources':{p:sha((ROOT/p).read_bytes()) for p in paths},
       'scope':'Owned repeated native optical output object to explicit offscreen render target; explicit public Color resolution, host premultiplication and raw source formats. Not automatic runtime working-space selection, actual system pre-display resource identity, EDR or display lineage.'}
    path=E/'receipt.json'
    if scratch:path.write_text(dump(r))
    else:assert json.loads(path.read_text())==r
    print(dump({k:v for k,v in r.items() if k not in ('hashes','sources','groups')}))
if __name__=='__main__':main()
