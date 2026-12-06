"""Join recovered finite field, raw foreground binding, owned sample and native word.

Every row is independently replayed by Python before publication. Constant
fragments are stored once only after all 256 native pixels repeated exactly.
"""
import gzip,json,pathlib,struct,sys,hashlib
import foreground as fg
import edge
import constant
import taps
import paired_taps
from spatial import distance

DATA=fg.DATA

def rows():
    for family,module,sourcefn in (
        ('spatial',fg,lambda c:fg.source(c['seed'])),
        ('edge',edge,lambda c:fg.source(c['seed'])),
        ('constant',constant,lambda c:bytes.fromhex(c['rgba'])*1024),
        ('taps',taps,taps.source),
        ('paired-taps',paired_taps,taps.source),
    ):
        d=DATA if family=='spatial' else module.D
        cs=module.cases()
        if family in ('spatial','edge'):
            rs=json.loads(gzip.decompress((d/'readbacks.json.gz').read_bytes()))
        else:rs=json.loads((d/'readbacks.json').read_text())
        assert [c['name'] for c in cs]==[r['name'] for r in rs]
        for c,r in zip(cs,rs):
            assert r['first']==r['repeat']
            raw=sourcefn(c);file=d/c['sourceFiles'][0]
            assert raw==file.read_bytes()
            native=struct.unpack('<'+str(len(bytes.fromhex(r['first']))//2)+'H',bytes.fromhex(r['first']))
            src=struct.unpack('<4096H',raw)
            points=[]
            if family=='edge':
                points=[edge.point(c,x,y) for y in range(4) for x in range(64)]
            elif family=='spatial':
                for y in range(4):
                    for x in range(64):
                        d0,uv=fg.point(c,x,y)
                        a,b=[distance(-16+(j+.5)/4) for j in (x//2*2,x//2*2+1)]
                        points.append([*uv,1.,0.,distance(d0),fg.f(abs(a-b)),1.])
            else:
                d0=c.get('d',-4)
                v=c['vertices']
                points=[[v[6],v[7],1.,0.,distance(d0),0.,1.]]
            vals=[]
            for i,p in enumerate(points):
                got=[fg.word(x) for x in edge.evaluate(c,src,p)]
                want=list(native[4*i:4*i+4])
                vals.append((p,got,want))
            yield family,c,file.relative_to(fg.ROOT),vals

def build():
    result=[];stats={};residuals=[]
    for family,c,file,vals in rows():
        name=family+'/'+c['name'];st=stats.setdefault(family,dict(cases=0,words=0,exact=0))
        st['cases']+=1
        result.append('\t'.join(['C',name,c['uniform'],str(fg.word(c['edr'])),str(file)])+'\n')
        for i,(p,got,want) in enumerate(vals):
            st['words']+=4;st['exact']+=sum(a==b for a,b in zip(got,want))
            if got!=want:residuals.append([name,i,got,want])
            result.append('\t'.join(['P',*map(str,p),*map(str,want)])+'\n')
    return ''.join(result),dict(stats=stats,residuals=residuals,scope='Explicit finite half-source foreground; native output words, not fitted inputs or universal ISA proof.')

if __name__=='__main__':
    fixture,receipt=build()
    print(json.dumps(receipt if len(receipt['residuals'])<15 else {**receipt,'residuals':receipt['residuals'][:15],'residualCount':len(receipt['residuals'])}))
    assert not receipt['residuals']
    p=DATA/'runtime.tsv';r=DATA/'runtime-receipt.json'
    receipt['fixtureSHA256']=hashlib.sha256(fixture.encode()).hexdigest()
    if '--write' in sys.argv:
        p.write_text(fixture);r.write_text(json.dumps(receipt,indent=2)+'\n')
    else:assert p.read_text()==fixture and json.loads(r.read_text())==receipt
