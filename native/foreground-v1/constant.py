"""Constant-position/constant-texel controls separate accumulation from sampling."""
import collections
import gzip
import json
import pathlib
import struct
import sys
import math
from foreground import DATA, h, f, sat, word, EPS, THIRD, SEVENTH

D=DATA/'constant'

def cases():
    rows=[]
    # Exact dyadic values and two independently chosen held-out groups.
    palette=[
        (0,.0,.0,0),(.25,.5,.75,1),(.75,.25,.125,.375),
        (.03125,.0625,.125,.125),(.75,.5,.25,.5),
        (.5,.125,.875,.625),(1.5,.75,.25,.75),
        (0,.5,0,1),(.5,0,0,1),(0,0,.5,1),
        (.3125,.4375,.6875,.5625),(.96875,.09375,.71875,.84375),
        (.125,1.5,.625,.3125),(.4375,.5625,.1875,.6875),
        (1.75,.03125,.90625,.9375),(.90625,.34375,.21875,.4375),
    ]
    for i,(r,g,b,a) in enumerate(palette):
        raw=struct.pack('<4e',r*a,g*a,b*a,a)
        for j,(d,edr,op) in enumerate([(-8,1,0),(-4,.75,0),(-2,1.5,.25),(-.5,1.25,.625)]):
            prefix=[24,32,4,0,1,0,0,1,1,1,4,0]
            u=struct.pack('<32f',*prefix,1/32,0,0,1/32,5,.125,0,6,.125,0,1,0,-8,-1,op,op,1,0,0,0)
            v=[]
            for X,Y in [(-1,1),(1,1),(1,-1),(-1,-1)]:
                v.extend([X,Y,0,1,24+d,4,.5,.5])
            rows.append(dict(name=f'c{i}-{j}',prefix=prefix,uniform=u.hex(),vertices=v,seed=i,edr=edr,sourceWidth=32,sourceHeight=32,levels=1,format='half',sourceFiles=[f'c{i}.bin'],rgba=raw.hex(),d=d,op=op,heldout=i>=10))
    return rows

def build():
    D.mkdir(exist_ok=True)
    cs=cases()
    for c in cs:
        (D/c['sourceFiles'][0]).write_bytes(bytes.fromhex(c['rgba'])*1024)
    (D/'cases.json').write_text(json.dumps(cs,indent=2)+'\n')

def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in [a,b]]
        assert len(x)==2048 and x==y,c['name']
        # All fragment inputs are identical; require uniform native output.
        assert x==x[:8]*256,c['name']
        rows.append(dict(name=c['name'],first=x[:8].hex(),repeat=y[:8].hex()))
    (D/'readbacks.json').write_text(json.dumps(rows,indent=2)+'\n')

def candidate(c,division,weights,accum,alpha_order,rgb_order):
    r,g,b,a=struct.unpack('<4e',bytes.fromhex(c['rgba']))
    rgb=[r,g,b]
    if division=='half':
        rgb=[h(x/max(a,EPS)) for x in rgb]
    elif division=='reciprocal':
        rgb=[h(x*h(1/max(a,EPS))) for x in rgb]
    else:
        rgb=[f(x/max(a,EPS)) for x in rgb]
    acc=[0.]*4
    def put(i,w):
        w=h(w) if weights=='half' else w
        v=rgb[i]
        if accum=='half':
            acc[i]=h(acc[i]+h(w*v))
        elif accum=='fused':
            acc[i]=h(acc[i]+w*v)
        else:
            acc[i]=f(acc[i]+f(w*v))
    k=1.
    for _ in range(3):
        put(0,k);put(1,f(1-k));acc[3]=h(acc[3]+a);k=f(k-THIRD)
    k=0.
    for _ in range(4):
        put(1,f(1-k));put(2,k);acc[3]=h(acc[3]+a);k=f(k+THIRD)
    aa=h(f(SEVENTH*acc[3])) if alpha_order=='float' else h(h(SEVENTH)*acc[3])
    att=h(1-c['op']);edr=h(c['edr'])
    if rgb_order=='air':
        out=[h(h(h(v*w)*h(edr*aa))*att) for v,w in zip(acc,[.5,.333251953125,.5])]
    elif rgb_order=='late':
        out=[h(h(h(v*w)*edr)*h(aa*att)) for v,w in zip(acc,[.5,.333251953125,.5])]
    else:
        out=[h(h(v*w)*edr*aa*att) for v,w in zip(acc,[.5,.333251953125,.5])]
    return [word(x) for x in out+[h(aa*att)]]

def analyze():
    import itertools
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    rows=json.loads((D/'readbacks.json').read_text());assert [c['name'] for c in cs]==[r['name'] for r in rows]
    for c,r in zip(cs,rows):
        assert r['first']==r['repeat'] and (D/c['sourceFiles'][0]).read_bytes()==bytes.fromhex(c['rgba'])*1024
    stats={}
    for key in itertools.product(('half','reciprocal','float'),('float','half'),('half','fused','float'),('float','half'),('air','late','combined')):
        out={group:dict(words=0,exact=0) for group in ('discovery','heldout')}
        for c,r in zip(cs,rows):
            got=candidate(c,*key);want=struct.unpack('<4H',bytes.fromhex(r['first']))
            s=out['heldout' if c['heldout'] else 'discovery'];s['words']+=4;s['exact']+=sum(a==b for a,b in zip(got,want))
        stats['/'.join(key)]=out
    return dict(cases=len(cs),repeatWords=len(cs)*1024,distinctOutputs=len({r['first'] for r in rows}),candidates=stats,scope='Identical owned input fragments, half RGBA target; constant-source accumulation and attenuation only; no shader lowering proof.')

if __name__=='__main__':
    if sys.argv[1:]==['--build']:build()
    elif sys.argv[1:2]==['--capture']:capture(*sys.argv[2:])
    else:
        out=analyze()
        if '--write' in sys.argv:(D/'receipt.json').write_text(json.dumps(out,indent=2)+'\n')
        else:assert out==json.loads((D/'receipt.json').read_text())
        print({k:v for k,v in out.items() if k!='candidates'})
        for k,v in sorted(out['candidates'].items(),key=lambda kv:-sum(x['exact'] for x in kv[1].values()))[:12]:print(k,v)
