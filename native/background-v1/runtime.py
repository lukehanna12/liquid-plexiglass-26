"""Independent final candidate and native-word fixture assembly. No output-fitted points."""
import collections,gzip,hashlib,json,struct,sys
import spatial as sp
import isolated as iso
import holding as hold
import replay as base
import wide
from cases import build_cases,source
D=sp.D.parent
def build():
    lines=[];stats={};res=[]
    for name,root,cs,tex in [
        ('constant',D,build_cases(),lambda c:[source(c['seed'])]),
        ('spatial',sp.D,sp.cases(),lambda c:[sp.texture(c['seed'],l) for l in range(4)]),
        ('isolated',iso.D,iso.cases(),lambda c:[sp.texture(c['seed'],l) for l in range(4)]),
        ('holding',hold.D,hold.cases(),lambda c:[sp.texture(c['seed'],l) for l in range(4)]),('wide',wide.D,wide.cases(),wide.tex)]:
        rs=json.loads(gzip.decompress((root/'readbacks.json.gz').read_bytes()))
        assert cs==json.loads((root/'cases.json').read_text())
        for c,r in zip(cs,rs):
            assert c['name']==r['name'] and r['first']==r['repeat']
            ls=[]
            for b,fn in zip(tex(c),c['sourceFiles']):
                assert b==(root/fn).read_bytes()
                ls.append(struct.unpack('<'+'H'*(len(b)//2),b))
            target=struct.unpack('<1024H',bytes.fromhex(r['first']))
            case=name+'/'+c['name'];s=stats.setdefault(name,dict(cases=0,words=0,exact=0));s['cases']+=1
            lines.append('\t'.join(['C',case,c['uniform'],str(sp.word(c['edr'])),str(int(c['bleed'])),','.join(str((root/fn).relative_to(D.parents[2])) for fn in c['sourceFiles'])]))
            for y in range(4):
                for x in range(64):
                    p=sp.point(c,x,y);want=list(target[(64*y+x)*4:(64*y+x)*4+4])
                    got=list(map(sp.word,sp.evaluate(c,ls,p,'float','fused','fused','alpha-first')))
                    s['words']+=4;s['exact']+=sum(a==b for a,b in zip(got,want))
                    if got!=want:res.append([case,x,y,p,got,want])
                    uv,n,d,cov,sd=p
                    lines.append('\t'.join(map(str,['P',*uv,*n,d,cov,sd,1.,*want])))
    data=('\n'.join(lines)+'\n').encode()
    return data,dict(stats=stats,residuals=res,fixtureSHA256=hashlib.sha256(data).hexdigest(),scope='Independent final finite candidate on owned straight-field half-source background, explicit field state; no automatic producers.')
if __name__=='__main__':
    data,r=build()
    print(r['stats']);print('residuals',len(r['residuals']),r['residuals'][:10])
    if '--write' in sys.argv:
        (D/'runtime-receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        if not r['residuals']:(D/'runtime.tsv').write_bytes(data)
    else:
        assert r==json.loads((D/'runtime-receipt.json').read_text())
        if not r['residuals']:assert data==(D/'runtime.tsv').read_bytes()
    assert not r['residuals']
