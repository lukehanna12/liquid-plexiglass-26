"""Same-input optical interventions for remaining fractional-coverage residuals."""
import collections,gzip,json,pathlib,struct,sys
from spatial import D as S,cases as spatial_cases,texture,point,evaluate,word
D=S.parent/'isolated'
def cases():
    out=[]
    for c in spatial_cases():
        if not c['name'].startswith('spatial-combined-'):continue
        if c['seed'] not in (1,2,3):continue
        if c['name'].split('-')[-1] not in ('2','3'):continue
        for mode in ('original','no-holding','no-clamp','no-bleed','no-shadow','black-face','no-appearance','shadow-only-rgb','no-face-matrix'):
            b=bytearray.fromhex(c['uniform'])
            def half(k,v):struct.pack_into('<e',b,48+k,v)
            if mode in ('no-holding','no-appearance','shadow-only-rgb'):half(194,0)
            if mode in ('no-clamp','no-appearance','shadow-only-rgb'):half(200,0)
            if mode in ('no-bleed','no-appearance','black-face','shadow-only-rgb'):half(180,0)
            if mode in ('no-shadow','no-appearance'):half(190,0)
            if mode in ('black-face','shadow-only-rgb'):
                struct.pack_into('<12e',b,128,*([0]*12))
                half(182,1)
            if mode in ('no-face-matrix','no-appearance'):half(182,0)
            out.append(dict(c,name=c['name']+'-'+mode,uniform=b.hex()))
    return out
def build():
    for seed in (1,2,3):
        for l in range(4):(D/f'tex-{seed}-{l}.bin').write_bytes(texture(seed,l))
    (D/'cases.json').write_text(json.dumps(cases(),indent=2)+'\n')
def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in (a,b)]
        assert len(x)==2048 and x==y,c['name']
        rows.append(dict(name=c['name'],first=x.hex(),repeat=y.hex()))
    (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
def analyze():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    rs=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    ls={}
    for i in (1,2,3):
        ls[i]=[]
        for l in range(4):
            b=texture(i,l);assert b==(D/f'tex-{i}-{l}.bin').read_bytes()
            ls[i].append(struct.unpack('<'+'H'*(len(b)//2),b))
    stats={};res=[]
    for c,r in zip(cs,rs):
        assert c['name']==r['name'] and r['first']==r['repeat']
        want=struct.unpack('<1024H',bytes.fromhex(r['first']))
        for y in range(4):
            for x in range(64):
                p=point(c,x,y);target=list(want[(64*y+x)*4:(64*y+x)*4+4])
                got=list(map(word,evaluate(c,ls[c['seed']],p,'float','fused','fused','literal')))
                k=c['name'].split('-',5)[-1];s=stats.setdefault(k,[0,0]);s[0]+=sum(a==b for a,b in zip(got,target));s[1]+=4
                if got!=target:res.append([c['name'],x,y,list(p),got,target])
    return dict(cases=len(cs),wordsPerRun=len(cs)*1024,stats=stats,residuals=res,scope='Same-input shadow/face/bleed/holding/clamp interventions; retained residuals.')
if __name__=='__main__':
    if '--build' in sys.argv:build()
    elif '--capture' in sys.argv:capture(*sys.argv[-2:])
    else:
        r=analyze();p=D/'receipt.json'
        if '--write' in sys.argv:p.write_text(json.dumps(r,separators=(',',':'))+'\n')
        else:assert r==json.loads(p.read_text())
        print(r['stats']);print('residual points',len(r['residuals']));print(r['residuals'][:15])
