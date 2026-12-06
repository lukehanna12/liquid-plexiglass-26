"""Discriminating constant-position draws for weight, envelope and UV stages."""
import json,gzip,struct,pathlib,hashlib,sys,math,collections
import paired as p
D=p.D/'isolated'
def texture(kind):
    if kind.startswith('weight'):
        i=int(kind[-1])
        left,right=[((0,1,.125,1),(1,0,.9375,1)),((.125,.375,.875,1),(.9375,.0625,.1875,1)),((.00390625,.75,.1015625,1),(.515625,.125,.90234375,1))][i]
        return b''.join(struct.pack('<4e',*(left if x<16 else right)) for y in range(32) for x in range(32))
    return b''.join(struct.pack('<4e',(x+1)/256,((x*13+y*7)%31+1)/32,((x*11+y*3)%29+1)/32,1) for y in range(32) for x in range(256))
def draw(name,d,uv,ia,ii,oa,oi,st,en,op,m,normal,src,wide=0,complex_=1):
    c=dict(next(c for c in p.bases() if c['name']=='mixed-0'));b=bytearray.fromhex(c['uniform'])
    prefix=c['prefix'][:];prefix[4]=normal[0];prefix[6]=normal[1]
    struct.pack_into('<12f',b,0,*prefix);struct.pack_into('<10f',b,48,*m,ia,ii,oa,oi,st,en);struct.pack_into('<e',b,240,op);struct.pack_into('<e',b,254,wide);struct.pack_into('<e',b,256,complex_)
    vertices=[]
    for X,Y in [(-1,1),(1,1),(1,-1),(-1,-1)]:vertices.extend([X,Y,0,1,24+d,8,*uv])
    c.update(name=name,prefix=prefix,uniform=b.hex(),vertices=vertices,sourceWidth=32 if src.startswith('weight') else 256,sourceHeight=32,levels=1,format='half',sourceFiles=[src+'.bin'])
    return c
def parameters():
    return [
        ('mixed',-8,-1,.75),('reverse',-1,-8,.5),('held',-10,-2,.625),
        ('heldA',-.75,-6.5,.375),('heldB',-9.5,-.375,.875),('heldC',-12,-1.75,.5625)]
def cases():
    out=[]
    for group,st,en,op in parameters():
        for x in range(64):
            d=-16+(x+.5)/4
            # The two actual samples are exact plateaus, not inferred by output fitting.
            for wide in (0,1):
                for src in ['weight0','weight1','weight2']:
                    out.append(draw(f'w-{group}-{x}-{wide}-{src}',d,[.125,.5],0,1,.75,0,st,en,op,[1,0,0,1],[1,0],src,wide))
    # Source coordinate reference on original mismatch t values and independent
    # controls selected on the dyadic lattice, not from inferred best coefficients.
    for group,inv in [('original',.125),('hold',.09375),('hold2',.1875),('hold3',.078125),('hold4',.15625)]:
        for x in range(64):
            d=-16+(x+.5)/4
            if group=='hold':d-=.0625
            if group=='hold2':d+=.0625
            for mode in ['native','direct']:
                t=p.sat(p.h(-p.h(d)*p.h(inv)))
                s=p.h(.5-.5*p.h(math.sqrt(p.h(p.h(2-t)*t))))
                uv=[.25,.5] if mode=='native' else [.25+s,.5]
                out.append(draw(f'e-{group}-{x}-{mode}',d,uv,.5,inv,0,1,-8,-1,0,[1,0,0,1],[1,0],'coord',complex_=int(mode=='native')))
    return out
def build():
    D.mkdir(exist_ok=True)
    for name in ['weight0','weight1','weight2','coord']:(D/(name+'.bin')).write_bytes(texture(name))
    (D/'cases.json').write_text(json.dumps(cases(),separators=(',',':'))+'\n')
def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(pathlib.Path(q)/(c['name']+'.bin')).read_bytes() for q in [a,b]]
        assert x==y and len(x)==2048
        # Every pixel has the same constant inputs; retain the full readback.
        assert x==x[:8]*256,c['name']
        rows.append([c['name'],x.hex(),y.hex()])
    (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
def read():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    for name in ['weight0','weight1','weight2','coord']:assert texture(name)==(D/(name+'.bin')).read_bytes()
    rows=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    assert [r[0] for r in rows]==[c['name'] for c in cs]
    assert all(x==y and len(x)==4096 and x==x[:16]*256 for _,x,y in rows)
    return {n:struct.unpack('<4e',bytes.fromhex(x[:16])) for n,x,y in rows}
def analysis():
    obs=read();out={};res=[]
    for group,st,en,op in parameters():
        g=out.setdefault(group,collections.Counter())
        for x in range(64):
            d=-16+(x+.5)/4
            expected=p.h(op*p.h(p.sat(p.f(d*p.f(1/p.f(en-st))+p.f(-st/p.f(en-st))))))
            for wide in (0,1):
                tag=f'w-{group}-{x}-{wide}-';w,c,_,alpha=obs[tag+'weight0'];assert alpha==1
                g[f'weight-{wide}']+=w==expected;g[f'complement-{wide}']+=c==p.h(1-w);g[f'weightWords-{wide}']+=1
                if w!=expected:res.append([group,x,wide,d,w,expected,c])
                for src in ['weight0','weight1','weight2']:
                    a=struct.unpack('<4e',texture(src)[:8]);b=struct.unpack('<4e',texture(src)[-8:]);got=obs[tag+src]
                    for name,fn in [
                        ('separate',lambda a,b:p.h(a+p.h(p.h(b-a)*w))),
                        ('fused',lambda a,b:p.h(a+p.h(b-a)*w)),
                        ('float',lambda a,b:p.h(a+(b-a)*w)),
                        ('weighted-fused',lambda a,b:p.h(p.h(a*c)+b*w)),
                        ('weighted-fused-reverse',lambda a,b:p.h(a*c+p.h(b*w))),
                        ('weighted',lambda a,b:p.h(p.h(a*c)+p.h(b*w))),
                        ('weighted-wide',lambda a,b:p.h(a*c+b*w)),
                        ('complement-wide',lambda a,b:p.h(p.h(a*(1-w))+b*w)),
                        ('inverse-fused',lambda a,b:p.h(b+p.h(a-b)*c)),
                    ]:
                        g[f'mix-{wide}-{name}']+=sum(fn(i,j)==k for i,j,k in zip(a[:3],b[:3],got[:3]))
                    g[f'mixWords-{wide}']+=3
    env={}
    for group,inv in [('original',.125),('hold',.09375),('hold2',.1875),('hold3',.078125),('hold4',.15625)]:
        mismatch=[]
        for x in range(64):
            a=obs[f'e-{group}-{x}-native'];b=obs[f'e-{group}-{x}-direct']
            if a!=b:mismatch.append([x,a,b])
        env[group]={'exact':64-len(mismatch),'mismatches':mismatch}
    return {'cases':len(cases()),'wordsPerRun':len(cases())*1024,'groups':{k:dict(v) for k,v in out.items()},'weightResiduals':res,'envelope':env,'readbackSHA256':p.sha((D/'readbacks.json.gz').read_bytes())}
if __name__=='__main__':
    if '--generate' in sys.argv:build()
    elif '--capture' in sys.argv:capture(*sys.argv[-2:])
    else:
        r=analysis()
        if '--write' in sys.argv:(D/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        else:assert r==json.loads((D/'receipt.json').read_text())
        print(json.dumps(r))
