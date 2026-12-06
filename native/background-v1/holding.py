"""Paired native holding candidate and mix: independently controlled alpha,
white multiplier, ramp, and narrow/wide selector on same-input fields."""
import collections,gzip,itertools,json,pathlib,struct,sys
from spatial import D as S,cases as spatial_cases,texture,point,evaluate,word,val,h,f
D=S.parent/'holding'
def cases():
    out=[]
    for c in spatial_cases():
        if not c['name'].startswith('spatial-combined-'):continue
        if c['seed'] not in (1,2,3):continue
        if c['name'].split('-')[-1] not in ('2','3'):continue
        for white in (.6875,1.3125,1.5):
            for mode in ('unmodified','base','candidate','ramp-quarter','ramp-threequarters','ramp-native'):
                b=bytearray.fromhex(c['uniform'])
                def half(k,v):struct.pack_into('<e',b,48+k,v)
                half(200,0);half(204,white)
                if mode=='base':half(194,0)
                elif mode=='candidate':
                    half(194,1);half(196,8);half(198,9)
                elif mode=='ramp-quarter':
                    half(194,.25);half(196,8);half(198,9)
                elif mode=='ramp-threequarters':
                    half(194,.75);half(196,8);half(198,9)
                elif mode=='ramp-native':half(194,.75)
                # Eliminate EDR rounding from stage comparisons.
                out.append(dict(c,name=c['name']+'-'+str(white)+'-'+mode,uniform=b.hex(),edr=1.))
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
def candidate(v,a,w,k):
    den=max(a,1678/16777216);alpha=max(0,min(1,a))
    # AIR multiplications and division; independently enumerated association.
    if k=='literal':return h(h(h(w*v)*alpha)/den)
    if k=='ratio':return h(h(w*v)*h(alpha/den))
    if k=='wide':return h(w*v*alpha/den)
    if k=='product':return h(h(w*v)*alpha/den)
    if k=='alpha-first':return h(h(h(w*alpha)*v)/den)
    if k=='v-alpha-first':return h(h(w*h(v*alpha))/den)
    if k=='divide-first':return h(h(w*h(v/den))*alpha)
    if k=='divide-last-wide':return h(h(w*alpha*v)/den)
    if k=='scale-first':return h(v*h(h(w*alpha)/den))
    if k=='ratio-first':return h(v*h(w*h(alpha/den)))
    if k=='straight-first':return h(h(v/den)*h(w*alpha))
    if k=='cancel':return h(w*v) if a>=1678/16777216 and a<=1 else h(w*v*alpha/den)
    raise ValueError(k)
def analyze():
    cs=cases();assert cs==json.loads((D/'cases.json').read_text())
    rs=json.loads(gzip.decompress((D/'readbacks.json.gz').read_bytes()))
    ob={}
    for c,r in zip(cs,rs):
        assert c['name']==r['name'] and r['first']==r['repeat']
        ob[c['name']]=struct.unpack('<1024H',bytes.fromhex(r['first']))
    for i in (1,2,3):
        for l in range(4):assert texture(i,l)==(D/f'tex-{i}-{l}.bin').read_bytes()
    stats={};mixstats={};res=[]
    kinds=('literal','ratio','wide','product','alpha-first','v-alpha-first','divide-first','divide-last-wide','scale-first','ratio-first','straight-first','cancel')
    for c in cs:
        if not c['name'].endswith('-candidate'):continue
        prefix=c['name'][:-len('-candidate')]
        b=ob[prefix+'-base'];m=ob[c['name']]
        white=struct.unpack_from('<e',bytes.fromhex(c['uniform']),48+204)[0]
        partition='heldout' if c['seed']==3 else 'discovery'
        for i in range(256):
            a=val(b[i*4+3]);target=m[i*4:i*4+3]
            for k in kinds:
                s=stats.setdefault(partition+'/'+k,[0,0]);g=[word(candidate(val(b[i*4+j]),a,white,k)) for j in range(3)]
                s[0]+=sum(x==y for x,y in zip(g,target));s[1]+=3
            # Verify mixing using separately observed native base and candidate.
            for mode,t in [('ramp-quarter',.25),('ramp-threequarters',.75)]:
                want=ob[prefix+'-'+mode][i*4:i*4+4]
                wide=struct.unpack_from('<e',bytes.fromhex(c['uniform']),48+206)[0]>0
                for name,fn in [('known',lambda x,y:h(x+(y-x)*t) if wide else h(h(x*(1-t))+y*t)),
                                ('wide',lambda x,y:h(x+(y-x)*t)),('narrow',lambda x,y:h(h(x*(1-t))+y*t))]:
                    got=[word(fn(val(x),val(y))) for x,y in zip(b[i*4:i*4+4],m[i*4:i*4+4])]
                    s=mixstats.setdefault(partition+'/'+mode+'/'+name,[0,0]);s[0]+=sum(x==y for x,y in zip(got,want));s[1]+=4
    return dict(cases=len(cs),wordsPerRun=len(cs)*1024,candidates=stats,mix=mixstats,scope='Paired holding-only candidate and blend with native same-input base; no output-fitted coefficients.')
if __name__=='__main__':
    if '--build' in sys.argv:build()
    elif '--capture' in sys.argv:capture(*sys.argv[-2:])
    else:
        r=analyze();p=D/'receipt.json'
        if '--write' in sys.argv:p.write_text(json.dumps(r,indent=2)+'\n')
        else:assert r==json.loads(p.read_text())
        print(r['candidates']);print(r['mix'])
