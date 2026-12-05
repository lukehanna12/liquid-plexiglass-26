"""Exact rational reference for finite arithmetic; distinguish observations from proofs."""
import collections, decimal, functools, gzip, hashlib, json, math, pathlib, struct, sys
from fractions import Fraction
from cases import inputs
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'native/numeric'))
from exact import unpack,pack,sqrt_word
DATA=ROOT/'evidence/qualification/native-gpu-numeric-v1'
NAMES='raw add sub mul div fma mul_add min max abs saturate compare narrow floor ceil trunc rint round sqrt rsqrt exp2 log2 sin cos powr half_widen half_add half_sub half_mul half_div half_fma half_mul_add half_min half_max half_compare half_neg neg int fract abs_angle'.split()
def sha(b):return hashlib.sha256(b).hexdigest()
def cls(w,n):
    exp=(w>>({16:10,32:23}[n]))&({16:31,32:255}[n]);frac=w&((1<<({16:10,32:23}[n]))-1)
    return ('nan' if frac else 'inf') if exp==({16:31,32:255}[n]) else ('subnormal' if frac else 'zero') if not exp else 'normal'
def flush(w,n):
    return w& (1<<(n-1)) if cls(w,n)=='subnormal' else w
@functools.lru_cache(maxsize=65536)
def convert(w,a,b):
    v,s=unpack(w,a)
    if isinstance(v,str):
        return ((1<<b-1) if s else 0) | ({16:0x7c00,32:0x7f800000}[b]) | ((1<<({16:9,32:22}[b])) if v=='nan' else 0)
    return pack(v,b,s)
def binary(op,a,b,c,n,ftz=False):
    if ftz:a,b,c=[flush(w,n) for w in (a,b,c)]
    x,s=unpack(a,n);y,t=unpack(b,n);z,u=unpack(c,n)
    if isinstance(x,str) or isinstance(y,str) or (op in ('fma','mul_add') and isinstance(z,str)):return None
    if op in ('add','sub'):
        if op=='sub':y=-y;t^=1
        v=x+y;sign=s&t if not x and not y else 0
    elif op=='mul':v=x*y;sign=s^t
    elif op=='div':
        if not y:return None
        v=x/y;sign=s^t
    elif op=='fma':
        p=x*y;v=p+z;sign=(s^t)&u if not p and not z else 0
    elif op=='mul_add':
        p=pack(x*y,n,s^t)
        if ftz:p=flush(p,n)
        return binary('add',p,c,0,n,ftz)
    elif op in ('min','max'):
        v=(min if op=='min' else max)(x,y);sign=(s|t if op=='min' else s&t) if not x and not y else (s if x==v else t)
    elif op=='compare':return (x<y)|((x==y)<<1)|((x>y)<<2)|((x!=y)<<3)
    else:raise ValueError(op)
    w=pack(v,n,sign)
    return flush(w,n) if ftz else w
def unary(op,a,n,ftz=False):
    if op=='raw':return a
    if op=='abs':return a&((1<<(n-1))-1)
    if op=='neg':return a^(1<<(n-1))
    if ftz:a=flush(a,n)
    x,s=unpack(a,n)
    if isinstance(x,str):return None
    if op=='saturate':return pack(max(Fraction(0),min(Fraction(1),x)),n)
    if op=='floor':q=math.floor(x)
    elif op=='ceil':q=math.ceil(x)
    elif op=='trunc':q=int(x)
    elif op=='rint':q=round(x)
    elif op=='round':q=math.floor(abs(x)+Fraction(1,2))*(-1 if s else 1)
    else:raise ValueError(op)
    return pack(Fraction(q),n,s)
@functools.lru_cache(maxsize=8192)
def refs(row):
    a,b,c,u,v,h,j,k=row
    ref=[None]*40;daz=[None]*40
    for slot,op in [(1,'add'),(2,'sub'),(3,'mul'),(4,'div'),(5,'fma'),(6,'mul_add'),(7,'min'),(8,'max'),(11,'compare')]:
        ref[slot]=binary(op,a,b,c,32);daz[slot]=binary(op,a,b,c,32,True)
    for slot,op in [(0,'raw'),(9,'abs'),(10,'saturate'),(13,'floor'),(14,'ceil'),(15,'trunc'),(16,'rint'),(17,'round'),(36,'neg')]:
        ref[slot]=unary(op,a,32);daz[slot]=unary(op,a,32,True)
    ref[12]=daz[12]=convert(a,32,16)
    ref[25]=daz[25]=convert(h,16,32)
    for slot,op in [(26,'add'),(27,'sub'),(28,'mul'),(29,'div'),(30,'fma'),(31,'mul_add'),(32,'min'),(33,'max'),(34,'compare')]:
        ref[slot]=binary(op,h,j,k,16);daz[slot]=binary(op,h,j,k,16,True)
    ref[35]=daz[35]=unary('neg',h,16)
    x,_=unpack(u,32);y,_=unpack(v,32)
    ref[18]=daz[18]=sqrt_word(u,32)
    # Decimal high-precision transcendental reference, convergence checked
    # at 80 and 100 digits; observed errors, not a global libm proof.
    def trans(prec):
        with decimal.localcontext() as ctx:
            ctx.prec=prec
            D=decimal.Decimal;X=D(x.numerator)/D(x.denominator);Y=D(y.numerator)/D(y.denominator)
            sin=Y;cos=D(1);s=Y;t=D(1)
            for i in range(1,100):
                s=-s*Y*Y/D((2*i)*(2*i+1));t=-t*Y*Y/D((2*i-1)*(2*i));sin+=s;cos+=t
                if abs(s)<D(10)**(-prec-2) and abs(t)<D(10)**(-prec-2):break
            return [pack(Fraction(q),32) for q in (1/X.sqrt(),(Y*D(2).ln()).exp(),X.ln()/D(2).ln(),sin,cos,(Y*X.ln()).exp())]
    r=trans(80);assert r==trans(100)
    ref[19:25]=daz[19:25]=r
    ref[37]=daz[37]=int(y)&0xffffffff
    ref[38]=daz[38]=pack(y-math.floor(y),32)
    ref[39]=daz[39]=v&0x7fffffff
    return ref,daz
def ordered(x,n):
    sign=1<<(n-1)
    return (sign-(x&(sign-1))) if x&sign else sign+x
def webgpu():
    rows=json.loads((DATA/'portable-replay.json').read_text()); reports={}
    for profile in ('apple-metal-webgpu','portable-webgpu'):
        r=json.loads((DATA/'webgpu'/(profile+'.json')).read_text())
        raw=(DATA/'webgpu'/(profile+'.bin')).read_bytes()
        assert len(raw)==len(rows)*64 and sha(raw)==r['outputSHA256']
        assert sha((ROOT/'native/gpu-numeric/Probe.wgsl').read_bytes())==r['shaderSHA256']
        assert r['profile']==profile and r['rows']==len(rows) and r['words']==len(raw)//4
        assert r['adapter']['isFallbackAdapter']==(profile=='portable-webgpu')
        if profile=='apple-metal-webgpu':assert 'apple' in json.dumps(r['adapter']).lower()
        exact=zero=distinct=ff=fs=ef=es=0
        for row,got in zip(rows,struct.iter_unpack('<16I',raw)):
            want=row[5:]
            if want[3]!=want[4]:
                distinct+=1
                ff+=got[3]==want[3];fs+=got[3]==want[4]
                ef+=got[4]==want[3];es+=got[4]==want[4]
            for j,(a,b) in enumerate(zip(got,want)):
                if a==b:exact+=1
                elif j in (3,4) and a in (want[3],want[4]):pass
                elif j not in (8,9,14) and not (a&0x7fffffff) and not (b&0x7fffffff):zero+=1
                else:raise ValueError((profile,j,a,b))
        assert (exact,zero,distinct,ff,fs,ef,es)==tuple(r[k] for k in ('exact','zeroSign','distinctFma','fmaFused','fmaSeparate','exprFused','exprSeparate'))
        reports[profile]=r
    return reports
def summarize():
    from relocation import canonical_ir
    for path in (DATA,DATA/'extra'):
        name='Extra.metal' if path.name=='extra' else 'Probe.metal'
        for profile in ('precise','fast'):
            text=(path/(profile+'.ll')).read_text()
            relocated=text.replace('/private/tmp/lp26-pass09-b665584/repo/','/arbitrary/relocated/checkout/')
            assert relocated!=text and canonical_ir(text,name)==canonical_ir(relocated,name)
            changed=relocated.replace(' = load i32',' = load volatile i32',1)
            assert changed!=relocated and canonical_ir(changed,name)!=canonical_ir(text,name)
    inp=inputs();cap=json.loads((DATA/'capture.json').read_text());counts={};sample_rows={}
    for profile in ('precise','fast'):
        for batch in ('discovery','heldout','ordinary','narrow'):
            raw=(DATA/'narrow.bin').read_bytes() if batch=='narrow' else gzip.decompress((DATA/f'{profile}-{batch}.bin.gz').read_bytes())
            n=2 if batch=='narrow' else 40
            runs=[r for r in cap['runs'] if r['profile']==profile and r['batch']==batch]
            assert len(runs)==2 and all(r['sha256']==sha(raw) and r['commandStatus']==4 and r['device']=='Apple M2' and r['words']==len(raw)//4 for r in runs)
            for r in runs:assert r['rows']==len(raw)//(4*n)
    for batch in ('discovery','heldout','ordinary'):
        rows=list(struct.iter_unpack('<8I',inp[batch]));results={p:list(struct.iter_unpack('<40I',gzip.decompress((DATA/f'{p}-{batch}.bin.gz').read_bytes()))) for p in ('precise','fast')}
        assert all(len(x)==len(rows) for x in results.values())
        report={p:{name:collections.Counter() for name in NAMES} for p in results};diff=collections.Counter()
        for i,row in enumerate(rows):
            ref,daz=refs(row)
            for j,name in enumerate(NAMES):
                if results['precise'][i][j]!=results['fast'][i][j]:diff[name]+=1
                bits=16 if j==12 or 26<=j<=33 or j==35 else 32
                for p in results:
                    actual=results[p][i][j];q=report[p][name];q['rows']+=1
                    expected=ref[j];alt=daz[j]
                    if expected is None:q['outside_finite_reference']+=1;continue
                    q['exact_ieee']+=actual==expected;q['exact_daz_ftz']+=actual==alt
                    if j in (11,34,37):continue
                    if cls(expected,bits)=='nan':
                        q['nan_class_match']+=cls(actual,bits)=='nan';continue
                    if cls(actual,bits)=='nan':q['unexpected_nan']+=1;continue
                    if actual!=expected and cls(actual,bits)=='zero' and cls(expected,bits)=='zero':q['zero_sign_difference']+=1
                    if actual!=expected and cls(actual,bits) in ('normal','subnormal','zero') and cls(expected,bits) in ('normal','subnormal','zero'):
                        q['max_finite_ulp']=max(q['max_finite_ulp'],abs(ordered(actual,bits)-ordered(expected,bits)))
                    if actual!=expected and cls(actual,bits)!=cls(expected,bits):q['class_difference']+=1
                    if actual!=expected and actual!=alt:
                        key=f'{p}:{name}'
                        if key not in sample_rows:sample_rows[key]=dict(batch=batch,index=i,input=[hex(x) for x in row],actual=hex(actual),ieee=hex(expected),daz_ftz=hex(alt) if alt is not None else None)
        counts[batch]={'rows':len(rows),'profiles':report,'profile_differences':dict(diff)}
    nr=list(struct.iter_unpack('<I',inp['narrow']));summary=collections.Counter()
    a=(DATA/'narrow.bin').read_bytes();b=a
    assert a==b and len(a)==len(nr)*8
    for (x,),(h,w) in zip(nr,struct.iter_unpack('<2I',a)):
        e=convert(x,32,16);ew=convert(h,16,32)
        summary['rows']+=1
        if cls(e,16)=='nan':
            assert cls(h,16)=='nan' and cls(w,32)=='nan';summary['nan_class']+=1
        else:
            assert h==e and w==ew,(hex(x),hex(h),hex(e),hex(w),hex(ew))
            summary['exact_half_and_widen']+=1
    counts['narrow']=dict(summary)
    # Independently establish that an explicit FMA and two rounded stages are distinguishable.
    for batch in ('discovery','heldout','ordinary'):
        for profile in ('precise','fast'):
            rows=struct.iter_unpack('<40I',gzip.decompress((DATA/f'{profile}-{batch}.bin.gz').read_bytes()))
            counts[batch]['profiles'][profile]['fma_separation']=sum(r[5]!=r[6] and cls(r[5],32)!='nan' and cls(r[6],32)!='nan' for r in rows)
    hashes={name:sha(raw) for name,raw in inp.items()}
    for profile in ('precise','fast'):
        for k in ('air','metallib'):
            assert sha((DATA/f'{profile}.{k}').read_bytes())==cap['profiles'][profile][k+'_sha256']
        ll=(DATA/f'{profile}.ll').read_text();assert ('air.compile.fast_math_'+('enable' if profile=='fast' else 'disable')) in ll
        assert 'air.fma.f32' in ll and 'air.fma.f16' in ll
    return {'schema':'lp26-owned-gpu-numeric-v1','target':cap['build']+' / '+cap['device'],'compiler':cap['compiler'],'inputs':hashes,'counts':counts,'counterexamples':sample_rows,
            'webgpu':webgpu(),
            'sources':{p:sha((ROOT/p).read_bytes()) for p in ['native/gpu-numeric/'+x for x in ('Probe.metal','Probe.m','Probe.wgsl','cases.py','capture.py','verify.py','replay.py','inventory.py','foreground.py','live.py','Extra.m','Extra.metal','extra_cases.py','extra_capture.py','extra_verify.py','relocation.py')] + ['native/numeric/exact.py','tests/native-gpu-numeric.test.mjs','tests/native_gpu_numeric.rs','scripts/gpu-numeric-check.mjs']},
            'artifacts':{str(p.relative_to(DATA)):sha(p.read_bytes()) for p in sorted(DATA.rglob('*')) if p.is_file() and p!=DATA/'receipt.json'},
            'scope':'Owned source-compiled Metal kernels; exact finite reference and observed ULP differences, not G14G instruction semantics or actual native Glass arithmetic.'}
if __name__=='__main__':
    rec=summarize()
    if '--write' in sys.argv:(DATA/'receipt.json').write_text(json.dumps(rec,indent=2)+'\n')
    else:assert rec==json.loads((DATA/'receipt.json').read_text())
    print(json.dumps({k:v for k,v in rec.items() if k not in ('counts','counterexamples','artifacts','sources')}))
    for b,r in rec['counts'].items():
        print(b, r if b=='narrow' else {p:{k:(v.get('exact_ieee'),v.get('exact_daz_ftz'),v.get('rows'),v.get('max_finite_ulp'),v.get('class_difference')) for k,v in o.items() if isinstance(v,dict)} for p,o in r['profiles'].items()})
