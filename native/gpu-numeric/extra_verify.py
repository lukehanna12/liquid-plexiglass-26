"""Exhaustive half-unary readbacks and finite vector candidate discrimination.

Log2 reference uses rational lower/upper atanh-series bounds; sqrt/rsqrt
compare squared adjacent-value midpoints. These bounds certify the mathematical
reference, not native QuartzCore instruction lowering.
"""
import collections,functools,gzip,itertools,json,math,pathlib,struct,sys,tempfile
from fractions import Fraction as Q
from extra_cases import inputs
from verify import DATA,ROOT,pack,unpack,sha,cls,ordered,convert
E=DATA/'extra'
HN=('raw','sqrt','rsqrt','log2','reciprocal','abs','neg','widen')
VN=('dot2_f32','dot3_f32','dot2_f16','dot3_f16','mix_f32',*(f'mix4_f32_{i}' for i in range(4)),'mix_f16',*(f'mix4_f16_{i}' for i in range(4)),*(f'clamp3_f16_{i}' for i in range(3)),*(f'clamp3_f32_{i}' for i in range(3)),'bool','int','int_to_float','int_abs','narrow2_0','narrow2_1','widen3_0','widen3_1','widen3_2','abs3_0','abs3_1','abs3_2')
def val(w,n):
    x,_=unpack(w,n);assert isinstance(x,Q);return x
def sqrt_q(x):
    lo,hi=0,0x7bff
    assert 0<x<val(hi,16)**2
    while hi-lo>1:
        mid=(hi+lo)//2
        if val(mid,16)**2>x:hi=mid
        else:lo=mid
    mid=(val(lo,16)+val(hi,16))/2
    return hi if x>mid**2 or x==mid**2 and lo&1 else lo
@functools.lru_cache(maxsize=2048)
def ln_bounds(y,terms):
    assert 1<=y<=2
    z=(y-1)/(y+1);z2=z*z
    power=z;s=Q(0)
    for k in range(terms):
        s+=power/(2*k+1);power*=z2
    # ln(y) = 2 * sum(z^(2k+1)/(2k+1)).
    # Positive remainder <= 2*z^(2N+1)/((2N+1)*(1-z²)).
    return 2*s,2*(s+power/((2*terms+1)*(1-z2)))
def log2_q(x):
    assert x>0
    e=x.numerator.bit_length()-x.denominator.bit_length()
    if x<Q(2)**e:e-=1
    y=x/Q(2)**e
    if y==1:return pack(Q(e),16)
    for n in (12,24,48,96):
        l,h=ln_bounds(y,n);l2,h2=ln_bounds(Q(2),n)
        a=pack(Q(e)+l/h2,16);b=pack(Q(e)+h/l2,16)
        if a==b:return a
    raise ArithmeticError(('log2 enclosure crosses rounding boundary',x))
def half_refs(h):
    x,s=unpack(h,16)
    refs=[h,None,None,None,None,h&0x7fff,h^0x8000,convert(h,16,32)]
    if not isinstance(x,str):
        if x>0:
            refs[1]=sqrt_q(x);refs[2]=sqrt_q(1/x);refs[3]=log2_q(x)
        elif not x:refs[1]=h
        if x:refs[4]=pack(1/x,16)
    return refs
def rnd(x,n):return val(pack(x,n),n)
def dot(xs,ys,n):
    p=[x*y for x,y in zip(xs,ys)]
    exact=pack(sum(p),n);allowed={exact}
    for w in {n,32}:
        for perm in itertools.permutations(p):
            candidates={rnd(perm[0],w)}
            for product in perm[1:]:
                candidates={rnd(t+q,w) for t in candidates for q in (product,rnd(product,w))}
            allowed.update(pack(t,n) for t in candidates)
    return exact,allowed
def mix(x,y,t,n):
    e=pack((1-t)*x+t*y,n);allowed={e}
    for w in {n,32}:
        for d in (y-x,rnd(y-x,w)):
            for p in (d*t,rnd(d*t,w)):
                allowed.add(pack(rnd(x+p,w),n))
        for u in (1-t,rnd(1-t,w)):
            for a in (x*u,rnd(x*u,w)):
                for b in (y*t,rnd(y*t,w)):
                    allowed.add(pack(rnd(a+b,w),n))
    return e,allowed
def vector_refs(row):
    a,b,c,t,v,h,j,k=row
    x,y,z,s,q=[val(w,32) for w in row[:5]]
    H,J,K=[val(w,16) for w in row[5:]]
    ht=rnd(s,16);hq=rnd(q,16)
    out=[dot((x,y),(y,z),32),dot((x,y,z),(y,z,q),32),dot((H,J),(J,K),16),dot((H,J,K),(rnd(x,16),rnd(y,16),rnd(z,16)),16)]
    for u,w in [(x,y),(x,y),(y,z),(z,q),(q,x)]:out.append(mix(u,w,s,32))
    for u,w in [(H,J),(H,J),(J,K),(K,hq),(hq,H)]:out.append(mix(u,w,ht,16))
    simple=[pack(max(Q(-1),min(Q(1),u)),16) for u in (H,J,K)]
    simple += [pack(max(Q(-1),min(Q(1),u)),32) for u in (x,y,z)]
    simple += [int(bool(x)),int(q)&0xffffffff,pack(Q(int(q)),32),abs(int(q)),convert(a,32,16),convert(b,32,16),convert(h,16,32),convert(j,16,32),convert(k,16,32),h&0x7fff,j&0x7fff,k&0x7fff]
    return out+[(w,{w}) for w in simple]
def width(j):return 16 if j in (2,3) or 9<=j<=16 or j in (24,25,29,30,31) else 32
def add(stats,got,want,n,allowed=None,integer=False):
    stats['rows']+=1
    if want is None:stats['outside_reference']+=1;return
    stats['reference_rows']+=1
    if got==want:stats['exact']+=1
    if allowed is not None:
        if len(allowed)>1:stats['discriminating']+=1
        if got in allowed:stats['candidate_match']+=1
        elif got==0x80000000>>(32-n) and 0 in allowed:stats['candidate_zero_sign']+=1
    if integer:return
    if cls(want,n)=='nan':
        stats['nan_class_match']+=cls(got,n)=='nan';return
    if cls(got,n)!=cls(want,n):stats['class_difference']+=1
    if cls(got,n) in ('normal','subnormal','zero') and cls(want,n) in ('normal','subnormal','zero'):
        stats['max_finite_ulp']=max(stats['max_finite_ulp'],abs(ordered(got,n)-ordered(want,n)))
    if got!=want and cls(got,n)=='zero' and cls(want,n)=='zero':stats['zero_sign_difference']+=1
def summarize():
    cap=json.loads((E/'capture.json').read_text());inp=inputs();reports={};raws={}
    for p in ('precise','fast'):
        assert cap['build']=='25F80' and cap['device']=='Apple M2'
        for ext in ('air','metallib','ll'):
            assert sha((E/f'{p}.{ext}').read_bytes())==cap['profiles'][p][ext+'_sha256']
        for fn,n in [('half_unary',8),('vector_ops',32)]:
            raw=gzip.decompress((E/f'{p}-{fn}.bin.gz').read_bytes());raws[p,fn]=raw
            runs=[r for r in cap['runs'] if r['profile']==p and r['function']==fn]
            assert len(runs)==2 and all(r['sha256']==sha(raw) and r['commandStatus']==4 and r['words']==len(raw)//4 for r in runs)
            assert all(r['rows']==len(raw)//(4*n) for r in runs)
    hs=[half_refs(w) for w in range(65536)]
    vs=[vector_refs(row) for row in struct.iter_unpack('<8I',inp['vector_ops'])]
    counterexamples={}
    for p in ('precise','fast'):
        hstat={n:collections.Counter() for n in HN};vstat={n:collections.Counter() for n in VN}
        pos={n:collections.Counter() for n in HN}
        for h,(row,ref) in enumerate(zip(struct.iter_unpack('<8I',raws[p,'half_unary']),hs)):
            for j,(got,want) in enumerate(zip(row,ref)):
                add(hstat[HN[j]],got,want,32 if j==7 else 16)
                if 0<h<0x7c00:
                    add(pos[HN[j]],got,want,32 if j==7 else 16)
                    if want!=got:counterexamples.setdefault(p+':'+HN[j],[]).append({'input':hex(h),'reference':hex(want),'actual':hex(got)})
        for row,ref in zip(struct.iter_unpack('<32I',raws[p,'vector_ops']),vs):
            for j,(got,(want,allow)) in enumerate(zip(row,ref)):
                add(vstat[VN[j]],got,want,width(j),allow,integer=j in (20,21,23))
        reports[p]={'all_raw_half_words':hstat,'positive_finite_nonzero_half_words':pos,'vector':vstat}
    assert len(hs)==65536 and len(vs)==4096 and len(VN)==32
    assert all(raws['precise',fn]==raws['fast',fn] for fn in inp)
    for profile in reports.values():
        assert all(v['candidate_match']==4096 for v in profile['vector'].values())
        for name,v in profile['positive_finite_nonzero_half_words'].items():
            assert v['exact']==(31741 if name=='log2' else 31743) and v['max_finite_ulp']==(1 if name=='log2' else 0)
    return {'schema':'lp26-owned-gpu-extra-v1','scope':'All binary16 encodings; exact rational square-root, reciprocal and rigorous log2 rounding reference on positive finite nonzero inputs; vector mathematical and finite candidate-lowering comparison. Not native Glass instruction proof.',
        'input_hashes':{k:sha(v) for k,v in inp.items()},'positive_finite_nonzero_count':0x7bff,'raw_half_count':65536,'vector_count':4096,
        'profile_equal':{fn:raws['precise',fn]==raws['fast',fn] for fn in inp},
        'reports':reports,'counterexamples':counterexamples,'sources':{name:sha((ROOT/'native/gpu-numeric'/name).read_bytes()) for name in ('Extra.m','Extra.metal','extra_cases.py','extra_capture.py','extra_verify.py','relocation.py')},'artifacts':{p.name:sha(p.read_bytes()) for p in sorted(E.iterdir()) if p.is_file() and p.name!='receipt.json'}}
def live():
    from extra_capture import capture
    from relocation import compare_capture,compare_ir
    with tempfile.TemporaryDirectory(prefix='lp26-gpu-extra-') as tmp:
        d=pathlib.Path(tmp);capture(d)
        compare_capture(json.loads((d/'capture.json').read_text()),json.loads((E/'capture.json').read_text()))
        for p in ('precise','fast'):compare_ir(d/(p+'.ll'),E/(p+'.ll'),'Extra.metal')
        for p in ('precise','fast'):
            for fn in inputs():
                raw=gzip.decompress((E/f'{p}-{fn}.bin.gz').read_bytes())
                for i in range(2):assert (d/f'{p}-{fn}-{i}.bin').read_bytes()==raw
        print('All 8 supplemental target process runs and linked metallib hashes reproduced exactly; IR agrees modulo source path')
if __name__=='__main__':
    if '--live' in sys.argv:live()
    else:
        r=summarize()
        if '--write' in sys.argv:(E/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        else:assert json.loads((E/'receipt.json').read_text())==r
        print(json.dumps({'profile_equal':r['profile_equal'],'half_positive':r['reports']['precise']['positive_finite_nonzero_half_words'],'vectors':{k:dict(v) for k,v in r['reports']['precise']['vector'].items()}}))
