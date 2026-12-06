"""Seven exact texel-center taps: isolate lane weights, alpha, and accumulation."""
import itertools
import json
import pathlib
import struct
import sys
from foreground import DATA, h, f, word, EPS, THIRD, SEVENTH

D=DATA/'taps'
def cases():
    profiles=[]
    # Source coordinates: center (16.5,16.5)/32, delta=(0,3/32).
    # Positive loop reads y=19,18,17 and negative loop reads y=16,15,14,13.
    # Distinguish each tap independently; vary its alpha while all others remain opaque.
    for tap in range(7):
        for lane in range(4):
            for value in (.25,.625):
                pixels=[[0.,0.,0.,1.] for _ in range(7)]
                pixels[tap][lane]=value
                profiles.append((f'isolated-{tap}-{lane}-{value}',pixels,1.,0.,False))
    # Independently specified varied alpha and chromatic inputs, including HDR.
    for i in range(48):
        pixels=[]
        for j in range(7):
            a=(1+(i*5+j*3)%16)/16
            rgb=[(1+(i*3+j*7)%31)/16,(1+(i*11+j*5)%29)/32,(1+(i*7+j*13)%23)/32]
            pixels.append([h(v*a) for v in rgb]+[a])
        profiles.append((f'pattern-{i}',pixels,[.75,1.,1.25,1.5][i%4],[0.,.125,.375,.625][(i//4)%4],i>=32))
    rows=[]
    for i,(name,pixels,edr,op,heldout) in enumerate(profiles):
        prefix=[24,32,4,0,1,0,0,1,1,1,4,0]
        u=struct.pack('<32f',*prefix,1/32,0,0,1/32,0,0,0,3,0,0,1,0,-8,-1,op,op,1,0,0,0)
        vertices=[]
        for X,Y in [(-1,1),(1,1),(1,-1),(-1,-1)]:
            vertices.extend([X,Y,0,1,20,4,16.5/32,16.5/32])
        raw=[struct.pack('<4e',*p).hex() for p in pixels]
        rows.append(dict(name=name,prefix=prefix,uniform=u.hex(),vertices=vertices,seed=i,edr=edr,sourceWidth=32,sourceHeight=32,levels=1,format='half',sourceFiles=[f'tap-{i}.bin'],pixels=raw,op=op,heldout=heldout))
    return rows

def source(c):
    tex=bytearray(struct.pack('<4e',.875,.625,.375,.5)*1024)
    for j,p in enumerate(c['pixels']):
        # Extend across the row; any cross-axis displacement is harmless.
        y=19-j
        tex[y*256:(y+1)*256]=bytes.fromhex(p)*32
    return bytes(tex)

def build():
    D.mkdir(exist_ok=True)
    cs=cases()
    for c in cs:(D/c['sourceFiles'][0]).write_bytes(source(c))
    (D/'cases.json').write_text(json.dumps(cs,indent=2)+'\n')

def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in [a,b]]
        assert len(x)==2048 and x==y and x==x[:8]*256,c['name']
        rows.append(dict(name=c['name'],first=x[:8].hex(),repeat=y[:8].hex()))
    (D/'readbacks.json').write_text(json.dumps(rows,indent=2)+'\n')

def eval_candidate(c,div,weights,accum,alpha_order,rgb_order):
    a=[0.]*4
    taps=[struct.unpack('<4e',bytes.fromhex(p)) for p in c['pixels']]
    def put(i,k,p):
        w=h(k) if weights=='half' else k
        v=p[i]/max(p[3],EPS)
        if div=='half':v=h(v)
        elif div=='reciprocal':v=h(p[i]*h(1/max(p[3],EPS)))
        else:v=f(v)
        if accum=='half':a[i]=h(a[i]+h(w*v))
        elif accum=='fused':a[i]=h(a[i]+w*v)
        else:a[i]=f(a[i]+f(w*v))
    k=1.
    for p in taps[:3]:
        put(0,k,p);put(1,f(1-k),p);a[3]=h(a[3]+p[3]);k=f(k-THIRD)
    k=0.
    for p in taps[3:]:
        put(1,f(1-k),p);put(2,k,p);a[3]=h(a[3]+p[3]);k=f(k+THIRD)
    alpha=h(f(SEVENTH*a[3])) if alpha_order=='float' else h(h(SEVENTH)*a[3])
    att=h(1-c['op']);edr=h(c['edr'])
    if rgb_order=='air':rgb=[h(h(h(v*w)*h(edr*alpha))*att) for v,w in zip(a,[.5,.333251953125,.5])]
    elif rgb_order=='late':rgb=[h(h(h(v*w)*edr)*h(alpha*att)) for v,w in zip(a,[.5,.333251953125,.5])]
    else:rgb=[h(h(v*w)*edr*alpha*att) for v,w in zip(a,[.5,.333251953125,.5])]
    return [word(v) for v in rgb+[h(alpha*att)]]

def analyze():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    rows=json.loads((D/'readbacks.json').read_text());assert [c['name'] for c in cs]==[r['name'] for r in rows]
    for c,r in zip(cs,rows):
        assert r['first']==r['repeat'] and (D/c['sourceFiles'][0]).read_bytes()==source(c)
    stats={}
    for key in itertools.product(('half','reciprocal','float'),('float','half'),('half','fused','float'),('float','half'),('air','late','combined')):
        out={g:dict(words=0,exact=0) for g in ('isolated','discovery','heldout')}
        for c,r in zip(cs,rows):
            got=eval_candidate(c,*key);want=struct.unpack('<4H',bytes.fromhex(r['first']))
            s=out['isolated' if c['name'].startswith('isolated') else 'heldout' if c['heldout'] else 'discovery'];s['words']+=4;s['exact']+=sum(a==b for a,b in zip(got,want))
        stats['/'.join(key)]=out
    return dict(cases=len(cs),repeatWords=len(cs)*1024,distinctOutputs=len({r['first'] for r in rows}),candidates=stats,scope='Seven exact texel-center taps with per-channel/alpha interventions and distinct independently chosen varied inputs.')

if __name__=='__main__':
    if sys.argv[1:]==['--build']:build()
    elif sys.argv[1:2]==['--capture']:capture(*sys.argv[2:])
    else:
        out=analyze()
        if '--write' in sys.argv:(D/'receipt.json').write_text(json.dumps(out,indent=2)+'\n')
        else:assert out==json.loads((D/'receipt.json').read_text())
        print({k:v for k,v in out.items() if k!='candidates'})
        for k,v in sorted(out['candidates'].items(),key=lambda kv:-sum(x['exact'] for x in kv[1].values()))[:12]:print(k,v)
