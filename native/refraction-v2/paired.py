"""Paired native observations of the same sampled lanes, not fitted images."""
import json, gzip, struct, pathlib, hashlib, sys, math, collections
ROOT=pathlib.Path(__file__).resolve().parents[2]
D=ROOT/'evidence/qualification/native-refraction-v2'
OLD=ROOT/'evidence/qualification/native-refraction-v1'
sys.path.insert(0,str(ROOT/'native/refraction-v1'))
from verify import h,f,sat,word,env,coordinates,sample
from cases import cases
def sha(b):return hashlib.sha256(b).hexdigest()
def source(seed):
    if seed<4:return (OLD/f'source-{seed}.bin').read_bytes()
    # Independently specified held-out patterns, with different alpha lattice.
    return b''.join(struct.pack('<4e',*(v*a for v in [(1+(x*5+y*3)%29)/32,(1+(x*3+y*11)%31)/32,(1+(x*7+y*5)%23)/32]),a)
        for y in range(32) for x in range(32) for a in [(5+(x*3+y*5+seed)%11)/16 if seed==5 else 1])
def bases():
    rows=[c for c in cases() if c['format']=='half' and c['name'].split('-')[0] not in ('negative','simple')]
    # New held-out profiles independently chosen before execution.
    for name,ia,ii,oa,oi,st,en,op,m,n,phase in [
        ('heldA',-2.75,.09375,5.625,.15625,-.75,-6.5,.375,[.0234375,-.01171875,.015625,.02734375],[.625,-.375],-.0625),
        ('heldB',4.375,.1875,-6.25,.078125,-9.5,-.375,.875,[-.01953125,.0078125,.02734375,.015625],[-.875,.625],.0625),
        ('heldC',6.0625,.0703125,2.375,.140625,-12,-1.75,.5625,[.03125,.017578125,-.013671875,.0234375],[.3125,.9375],-.1875)
    ]:
        for seed in [4,5]:
            c=dict(next(c for c in rows if c['name']=='mixed-0'))
            b=bytearray.fromhex(c['uniform']);p=c['prefix'][:];p[4]=n[0];p[6]=n[1]
            struct.pack_into('<12f',b,0,*p);struct.pack_into('<10f',b,48,*m,ia,ii,oa,oi,st,en);struct.pack_into('<e',b,240,op)
            v=c['vertices'][:]
            for i in range(4,32,8):v[i]+=phase
            c.update(name=f'{name}-{seed}',prefix=p,uniform=b.hex(),vertices=v,seed=seed,sourceFiles=[f'original-{seed}.bin'])
            rows.append(c)
    return rows
def generate():
    out=[]
    for base in bases():
        b=bytes.fromhex(base['uniform']);ia,ii,oa,oi=struct.unpack_from('<4f',b,64)
        for mode in ['original','rgb','alpha','inner-rgb','inner-alpha','outer-rgb','outer-alpha','mix32-rgb','mix32-alpha','mix32-original','zero-rgb','simple-rgb']:
            c=dict(base);z=bytearray(b)
            if mode.startswith(('inner-','outer-','zero-','simple-')):
                struct.pack_into('<e',z,240,0)
                if mode.startswith('outer-'):struct.pack_into('<2f',z,64,oa,oi)
                if mode.startswith(('zero-','simple-')):struct.pack_into('<f',z,64,0)
                if mode.startswith('simple-'):struct.pack_into('<e',z,256,0)
            if mode.startswith('mix32-'):struct.pack_into('<e',z,254,1)
            fmt=mode.split('-')[-1];c.update(name=base['name']+'-'+mode,uniform=z.hex(),sourceFiles=[f'{fmt}-{c["seed"]}.bin'])
            out.append(c)
    return out
def build():
    D.mkdir(exist_ok=True)
    for seed in range(6):
        raw=source(seed)
        (D/f'original-{seed}.bin').write_bytes(raw)
        pixels=list(struct.iter_unpack('<4H',raw))
        (D/f'rgb-{seed}.bin').write_bytes(b''.join(struct.pack('<4H',r,g,b,0x3c00) for r,g,b,a in pixels))
        (D/f'alpha-{seed}.bin').write_bytes(b''.join(struct.pack('<4H',a,a,a,0x3c00) for r,g,b,a in pixels))
    (D/'cases.json').write_text(json.dumps(generate(),indent=2)+'\n')
def capture(a,b):
    rows=[]
    for c in generate():
        x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in [a,b]]
        assert len(x)==2048 and x==y,c['name']
        rows.append(dict(name=c['name'],first=x.hex(),repeat=y.hex()))
    (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
def read():
    cs=generate();assert cs==json.loads((D/'cases.json').read_text())
    for seed in range(6):
        raw=source(seed);assert raw==(D/f'original-{seed}.bin').read_bytes()
        pixels=list(struct.iter_unpack('<4H',raw))
        assert (D/f'rgb-{seed}.bin').read_bytes()==b''.join(struct.pack('<4H',r,g,b,0x3c00) for r,g,b,a in pixels)
        assert (D/f'alpha-{seed}.bin').read_bytes()==b''.join(struct.pack('<4H',a,a,a,0x3c00) for r,g,b,a in pixels)
    rows=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    assert [r['name'] for r in rows]==[c['name'] for c in cs] and all(r['first']==r['repeat'] for r in rows)
    return {r['name']:struct.unpack('<1024e',bytes.fromhex(r['first'])) for r in rows}
def point(c,x,y):
    v=c['vertices'];d=v[4]+(v[12]-v[4])*(x+.5)/64-c['prefix'][0]
    uv=[v[i]+(v[8+i]-v[i])*(x+.5)/64+(v[24+i]-v[i])*(y+.5)/4 for i in [6,7]]
    return h(d),uv,[c['prefix'][4],c['prefix'][6]]
def analyze():
    obs=read();out={};residual=[]
    for c in bases():
        group=c['name'].rsplit('-',1)[0];g=out.setdefault(group,collections.Counter())
        b=bytes.fromhex(c['uniform']);ia,ii,oa,oi,st,en=struct.unpack_from('<6f',b,64);op=struct.unpack_from('<e',b,240)[0];m=struct.unpack_from('<4f',b,48)
        data={k:obs[c['name']+'-'+k] for k in ['original','rgb','alpha','inner-rgb','inner-alpha','outer-rgb','outer-alpha','mix32-rgb','mix32-alpha','mix32-original','zero-rgb','simple-rgb']}
        src=struct.unpack('<4096H',(D/f'rgb-{c["seed"]}.bin').read_bytes())
        for y in range(4):
            for x in range(64):
                j=4*(y*64+x);d,uv,n=point(c,x,y)
                if data['original'][j+3]!=1:continue # independent full-coverage stage
                w=h(op*h(sat(f(h(d)*f(1/f(en-st))+f(-st/f(en-st)))))) if op else 0
                a=data['inner-rgb'][j:j+3]+(data['inner-alpha'][j],)
                q=data['outer-rgb'][j:j+3]+(data['outer-alpha'][j],)
                target=data['rgb'][j:j+3]+(data['alpha'][j],)
                wide=data['mix32-rgb'][j:j+3]+(data['mix32-alpha'][j],)
                g['pixels']+=1
                for name,fun in [
                    ('mix-separate',lambda a,b:h(a+h(h(b-a)*w))),
                    ('mix-fused',lambda a,b:h(a+h(b-a)*w)),
                    ('mix-float',lambda a,b:h(a+(b-a)*w)),
                    ('mix-weighted',lambda a,b:h(h(a*h(1-w))+h(b*w))),
                    ('mix-weighted-fused',lambda a,b:h(h(a*h(1-w))+b*w)),
                    ('mix-weighted-fused-reverse',lambda a,b:h(a*h(1-w)+h(b*w))),
                    ('mix-inverse-fused',lambda a,b:h(b+h(a-b)*h(1-w))),
                    ('mix-inverse-float',lambda a,b:h(b+(a-b)*(1-w))),
                ]:
                    g[name]+=sum(fun(v,z)==t for v,z,t in zip(a,q,target))
                    g['wide-'+name]+=sum(fun(v,z)==t for v,z,t in zip(a,q,wide))
                g['mixWords']+=4
                for tag in ['','mix32-']:
                    v=data[tag+'rgb'][j:j+3];alpha=max(data[tag+'alpha'][j],1678/16777216);want=data[tag+'original'][j:j+3]
                    for name,fun in [('divide',lambda z:h(z/alpha)),('reciprocal-half',lambda z:h(z*h(1/alpha))),('reciprocal-f32',lambda z:h(f(z*f(1/alpha))))]:
                        g[tag+name]+=sum(min(1,max(-.75,fun(z)))==t for z,t in zip(v,want))
                    g[tag+'divideWords']+=3
                g['zero-simple-difference']+=sum(a!=b for a,b in zip(data['zero-rgb'][j:j+3],data['simple-rgb'][j:j+3]))
                for label,amount,inv,native in [('inner',ia,ii,a),('outer',oa,oi,q)]:
                    g[label+'Words']+=3
                    for em in ('separate','fused','continuous'):
                        for co in ('separate','fused','continuous'):
                            v=sample(src,coordinates(d,uv,n,m,amount,inv,em,co))[:3]
                            g[label+'/'+em+'/'+co]+=sum(t==z for t,z in zip(native[:3],v))
                if group.startswith('held') or group in ['reverse','normal']:
                    if any(h(a[k]+(q[k]-a[k])*w)!=target[k] for k in range(4)):
                        residual.append([c['name'],x,y,w,a,q,target,wide])
    return dict(cases=len(generate()),repeats=2,wordsPerRun=len(generate())*1024,groups={k:dict(v) for k,v in out.items()},residuals=residual,readbackSHA256=sha((D/'readbacks.json.gz').read_bytes()))
if __name__=='__main__':
    if '--generate' in sys.argv:build()
    elif '--capture' in sys.argv:capture(*sys.argv[-2:])
    else:
        r=analyze()
        if '--write' in sys.argv:(D/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        else:assert r==json.loads((D/'receipt.json').read_text())
        for k,g in r['groups'].items():
            print(k,'mix',g['mixWords'],sorted(((a,b) for a,b in g.items() if a.startswith('mix-') and not a.startswith('mix32')),key=lambda x:-x[1])[:3],'wide',sorted(((a,b) for a,b in g.items() if a.startswith('wide-')),key=lambda x:-x[1])[:2],'divide',g['divide'],g['reciprocal-half'],g['reciprocal-f32'],g['divideWords'],'zero-simple',g['zero-simple-difference'])
            for label in ('inner','outer'):print(label,g[label+'Words'],sorted(((a,b) for a,b in g.items() if a.startswith(label+'/')),key=lambda x:-x[1])[:3])
