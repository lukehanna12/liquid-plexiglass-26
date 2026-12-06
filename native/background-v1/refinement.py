"""Discriminate shadow bias contraction and holding product association.
Use independent existing spatial corpus; preserve original counterexamples.
"""
import collections,gzip,itertools,json,struct,sys
from spatial import D,cases,texture,point,evaluate,word
def analyze():
    cs=cases();rs=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    ls={i:[struct.unpack('<'+'H'*(len(texture(i,l))//2),texture(i,l)) for l in range(4)] for i in range(4)}
    stats={};res=[]
    for c,r in zip(cs,rs):
        assert c['name']==r['name'] and r['first']==r['repeat']
        want=struct.unpack('<1024H',bytes.fromhex(r['first']))
        for y in range(4):
            for x in range(64):
                p=point(c,x,y);target=list(want[(64*y+x)*4:(64*y+x)*4+4])
                for shadow,holding in itertools.product(('separate','fused'),('literal','ratio','wide','product')):
                    got=list(map(word,evaluate(c,ls[c['seed']],p,'float','fused',shadow,holding)))
                    key='/'.join([c['name'].split('-')[1],'heldout' if c['heldout'] else 'discovery',shadow,holding])
                    s=stats.setdefault(key,[0,0]);s[0]+=sum(a==b for a,b in zip(got,target));s[1]+=4
                    if (shadow,holding)==('fused','ratio') and got!=target:res.append([c['name'],x,y,list(p),got,target])
    return dict(stats=stats,residuals=res,scope='Shadow scale/bias half contraction and holding association candidate comparison; no fitted coefficients.')
if __name__=='__main__':
    r=analyze();p=D/'refinement.json'
    if '--write' in sys.argv:p.write_text(json.dumps(r,separators=(',',':'))+'\n')
    else:assert r==json.loads(p.read_text())
    total=collections.defaultdict(lambda:[0,0])
    for k,v in r['stats'].items():
        s=total['/'.join(k.split('/')[-2:])];s[0]+=v[0];s[1]+=v[1]
    print(dict(total));print('fused/ratio residuals',len(r['residuals']),r['residuals'][:5])
