"""Discriminate the reassociated three-lane blur sum using constant mip plateaus."""
import collections, json, gzip, pathlib, struct, math, sys
import lod, causal as c, paired as p, isolated as iso
D=p.D/'lod-order-v2'
h,f,sat=c.h,c.f,c.sat
def operand(d,shift,b,order):
    w=struct.unpack_from('<4e',b,208);ds=struct.unpack_from('<4e',b,216);z=h(d+shift)
    ramps=[h(sat(f(z*f(1/f(ds[i+1]-ds[i]))+f(-ds[i]/f(ds[i+1]-ds[i]))))) for i in range(3)]
    a,b1,c1=[h(x*y) for x,y in zip(w[1:],ramps)]
    q=h(w[0]-h(a+h(b1+c1))) if order=='right' else h(w[0]-h(h(a+b1)+c1))
    return h(f(struct.unpack_from('<f',b,88)[0]*q))
def log(v):return max(0,h(math.log2(h(.5*v+1) if v<2 else v)))
def cases():
    out=[]
    # Fixed, independently chosen nonzero and signed lanes; no output-derived coefficients.
    for group,blur,w,ds in [
      ('held',3.3125,[.875,-.125,.5,.25],[-13.5,-6.25,-1.125,3.75]),
      ('heldoutA',4.4375,[.9375,.1875,-.3125,.4375],[-15,-7.75,-2.375,2.5]),
      ('heldoutB',6.625,[1.125,-.1875,.625,-.375],[-18,-9.625,-1.75,4.125]),
      ('heldoutC',2.875,[.8125,-.21875,.34375,.109375],[-16.25,-5.625,-.875,3.25])]:
        selected=0
        template=iso.draw('template',-1,[.375,.5],0,1,0,1,-8,-1,0,[1,0,0,1],[1,0],'weight0')
        b=bytearray.fromhex(template['uniform']);struct.pack_into('<4e',b,208,*w);struct.pack_into('<4e',b,216,*ds)
        for i in range(2048):
            raw=-15.9921875+i/128
            if raw>=-.125:continue
            d=c.distance(raw)
            struct.pack_into('<f',b,88,1)
            q=[operand(d,0,b,k) for k in ('left','right')]
            if q[0]==q[1] or min(q)<=0:continue
            # Construct a bin boundary from the two mathematical candidates,
            # not from any observed native output. Select only disjoint bins.
            for bin_ in (37,52,85,119,151):
                threshold=2**(bin_/64)
                threshold=2*(threshold-1) if threshold<2 else threshold
                for delta in (-1/2048,0,1/2048):
                    blur0=f(threshold/(sum(q)/2)*(1+delta))
                    struct.pack_into('<f',b,88,blur0)
                    v=[operand(d,0,b,k) for k in ('left','right')]
                    if math.floor(log(v[0])*64)==math.floor(log(v[1])*64):continue
                    r=iso.draw(f'{group}-{i}-{bin_}-{selected}',raw,[.375,.5],0,1,0,1,-8,-1,0,[1,0,0,1],[1,0],'weight0')
                    for tag,bb in [('native',bytearray(b)),('left',bytearray(b)),('right',bytearray(b))]:
                        if tag!='native':
                            struct.pack_into('<e',bb,256,0)
                            struct.pack_into('<f',bb,88,v[tag=='right'])
                        out.append(dict(r,name=r['name']+'-'+tag,uniform=bb.hex(),levels=4,sourceFiles=[f'tex-0-{l}.bin' for l in range(4)],rawDistance=raw,operands=v))
                    selected+=1
                    break
                if selected>=12:break
            if selected>=12:break
        assert selected>=3,(group,selected)
    return out
def build():
    D.mkdir(exist_ok=True)
    for l in range(4):(D/f'tex-0-{l}.bin').write_bytes(lod.tex(0,l))
    (D/'cases.json').write_text(json.dumps(cases(),separators=(',',':'))+'\n')
def capture(a,b):
    rows=[]
    for r in cases():
        x,y=[(pathlib.Path(q)/(r['name']+'.bin')).read_bytes() for q in (a,b)]
        assert len(x)==2048 and x==y and x==x[:8]*256
        rows.append([r['name'],x.hex(),y.hex()])
    (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
def analyze():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    for l in range(4):assert lod.tex(0,l)==(D/f'tex-0-{l}.bin').read_bytes()
    rows=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()));assert [r[0] for r in rows]==[x['name'] for x in cs]
    assert all(a==b and a==a[:16]*256 for _,a,b in rows)
    obs={name:raw[:16] for name,raw,_ in rows};stats=collections.defaultdict(collections.Counter)
    for r in cs[::3]:
        key=r['name'].rsplit('-',1)[0];g=stats[key.split('-')[0]]
        a,b,v=[obs[key+'-'+tag] for tag in ['left','right','native']]
        assert a!=b
        g['contexts']+=1;g['left']+=v==a;g['right']+=v==b
        if v!=b:print('residual',key,r['operands'],v,a,b)
    # Re-evaluate the complete preceding multi-mip corpus with the single
    # independently discriminated order; do not overwrite the prior receipt.
    old=lod.lod
    lod.lod=lambda d,s,b:log(operand(d,s,b,'right'))
    try:r=lod.analyze()
    finally:lod.lod=old
    return dict(controls=len(cs),controlStats={k:dict(v) for k,v in stats.items()},controlSHA256=p.sha((D/'readbacks.json.gz').read_bytes()),multiMip=r)
if __name__=='__main__':
    if '--generate' in sys.argv:build()
    elif '--capture' in sys.argv:capture(*sys.argv[-2:])
    else:
        r=analyze()
        if '--write' in sys.argv:(D/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        else:assert r==json.loads((D/'receipt.json').read_text())
        print(r['controls'],r['controlStats'])
        s=r['multiMip']['stats'];print('multiMip',sum(v['exact'] for v in s.values()),sum(v['words'] for v in s.values()),'residuals',len(r['multiMip']['residuals']),r['multiMip']['residuals'][:5])
