"""Owned Metal BGRA8 inputs; independent discovery and held-out full output words.

Reuse the established optical point models and encoded Pass 12 sampler.
Do not infer source format selection, target blending, or new geometry.
"""
import gzip,hashlib,json,struct,sys
from pathlib import Path
from source import tex,sample
ROOT=Path(__file__).resolve().parents[2]
D=ROOT/'evidence/qualification/native-optical-bgra-v1'
family=sys.argv[1]
assert family in ('background','foreground')
sys.path.insert(0,str(ROOT/'native'/f'{family}-v1'))
import spatial as sp
if family=='foreground':
    import foreground as fg
    import edge
else:
    import cases as bg
    import holding
    import isolated
E=D/family
def cases():
    if family=='foreground':
        rows=[]
        for group,cs in [('spatial',fg.cases()),('edge',edge.cases())]:
            for c in cs:
                r=dict(c,format='bgra8',name=group+'-'+c['name'],sourceFiles=[f'tex-{c["seed"]}-0.bin'],partition='heldout' if c['seed']>=6 or c.get('heldout') else 'discovery',group=group)
                rows.append(r)
        return rows
    rows=[]
    for group,cs in [('spatial',sp.cases()),('holding',holding.cases()),('isolated',isolated.cases())]:
        for c in cs:
            # Balanced controls across the two actual mix selectors. Keep all
            # isolated branches, and independent spatial/mip/holding patterns.
            if group=='holding' and c['seed'] not in (1,3):continue
            r=dict(c,format='bgra8',name=group+'-'+c['name'],sourceFiles=[f'tex-{c["seed"]}-{l}.bin' for l in range(c['levels'])],group=group,partition='heldout' if c['seed']==3 or c.get('heldout') else 'discovery')
            b=bytearray.fromhex(c['uniform'])
            # The nominal label in earlier corpora did not bind wide; recover it.
            label=c['name'].removeprefix('spatial-').split('-')
            try:wide=int(label[2])
            except ValueError:raise ValueError(c['name'])
            assert wide in (0,1)
            struct.pack_into('<e',b,48+206,wide)
            if struct.unpack_from('<e',b,48+194)[0]<0:struct.pack_into('<e',b,48+194,0)
            r['uniform']=b.hex()
            rows.append(r)
    return rows

def build():
    E.mkdir(parents=True,exist_ok=True)
    cs=cases()
    for c in cs:
        for l,fn in enumerate(c['sourceFiles']):(E/fn).write_bytes(tex(c['seed'],l))
    (E/'cases.json').write_text(json.dumps(cs,separators=(',',':'))+'\n')
    print(family,'cases',len(cs))
def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(Path(p)/(c['name']+'.bin')).read_bytes() for p in (a,b)]
        assert len(x)==2048 and x==y,c['name']
        rows.append([c['name'],x.hex(),y.hex()])
    (E/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
def evaluate(c,ls,p):
    if family=='background':
        return sp.evaluate(c,ls,p,'float','fused','fused','alpha-first',sampler=sample)
    return edge.evaluate(c,ls,p,sampler=sample)
def point(c,x,y):
    if family=='background':
        uv,n,d,cov,sd=sp.point(c,x,y)
        return [*uv,*n,d,cov,sd,1.],(uv,n,d,cov,sd)
    if c['group']=='edge':p=edge.point(c,x,y)
    else:
        d,uv=fg.point(c,x,y)
        a,b=[sp.distance(-16+(j+.5)/4) for j in (x//2*2,x//2*2+1)]
        p=[*uv,1.,0.,sp.distance(d),fg.f(abs(a-b)),1.]
    return p,p
def analyze():
    cs=cases();assert cs==json.loads((E/'cases.json').read_text())
    rows=json.loads(gzip.decompress((E/'readbacks.json.gz').read_bytes()))
    assert len(rows)==len(cs)
    stats={};res=[];lines=[]
    for c,(name,raw,repeat) in zip(cs,rows):
        assert name==c['name'] and raw==repeat
        ls=[]
        for l,fn in enumerate(c['sourceFiles']):
            b=tex(c['seed'],l);assert b==(E/fn).read_bytes()
            ls.append((32>>l,32>>l,list(b)))
        native=struct.unpack('<1024H',bytes.fromhex(raw))
        s=stats.setdefault(c['partition'],dict(cases=0,words=0,exact=0,nonzero=0,partial=0));s['cases']+=1
        lines.append('\t'.join(['C',name,c['uniform'],str(struct.unpack('<H',struct.pack('<e',c['edr']))[0]),str(int(c.get('bleed',False))),','.join(str((E/fn).relative_to(ROOT)) for fn in c['sourceFiles'])]))
        for y in range(4):
            for x in range(64):
                vals,p=point(c,x,y);want=list(native[(64*y+x)*4:(64*y+x+1)*4])
                got=[struct.unpack('<H',struct.pack('<e',v))[0] for v in evaluate(c,ls,p)]
                s['words']+=4;s['exact']+=sum(v==w for v,w in zip(got,want));s['nonzero']+=any(want)
                s['partial']+=0<struct.unpack('<e',struct.pack('<H',want[3]))[0]<1
                if got!=want:res.append([name,x,y,vals,got,want])
                lines.append('\t'.join(map(str,['P',*vals,*want])))
    data=('\n'.join(lines)+'\n').encode()
    return data,dict(family=family,stats=stats,residuals=res,fixtureSHA256=hashlib.sha256(data).hexdigest(),scope='Owned encoded BGRA8 source, explicit independently derived finite straight-field state, RGBA16Float output, repeated native draws; no automatic source selection.')
if __name__=='__main__':
    if '--build' in sys.argv:build()
    elif '--capture' in sys.argv:capture(*sys.argv[-2:])
    else:
        data,r=analyze();print(family,r['stats'],'residuals',len(r['residuals']),r['residuals'][:4])
        if '--write' in sys.argv:
            (E/'runtime-receipt.json').write_text(json.dumps(r,separators=(',',':'))+'\n')
            if not r['residuals']:(E/'runtime.tsv').write_bytes(data)
        else:
            assert r==json.loads((E/'runtime-receipt.json').read_text())
            if not r['residuals']:assert data==(E/'runtime.tsv').read_bytes()
