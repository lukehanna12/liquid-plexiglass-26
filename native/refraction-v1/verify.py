"""Replay explicit AIR candidates, not a target fast-math proof.

Independent Python half-word arithmetic and sampler replay. Raw target reads
are never replaced by reference outputs. No coordinate or coefficient fitting.
"""
import gzip
import hashlib
import json
import math
import struct
import sys
from cases import DATA, ROOT, cases, sources

def h(x):
    return struct.unpack('<e',struct.pack('<e',x))[0]
def f(x):
    return struct.unpack('<f',struct.pack('<f',x))[0]
def word(x):
    return struct.unpack('<H',struct.pack('<e',x))[0]
def sat(x):
    return max(0,min(1,x))
def sha(b):
    return hashlib.sha256(b).hexdigest()
def env(d,a,inv,mode):
    if mode=='continuous':
        t=sat(-d*inv)
        return a*(1-math.sqrt(t*(2-t)))
    t=sat(h(-h(d)*h(inv)))
    r=sat(h(math.sqrt(h(h(2-t)*t))))
    return h(h(a)-(r*h(a) if mode=='fused' else h(r*h(a))))
def coordinates(d,uv,normal,matrix,a,inv,mode,coord):
    n=[h(f(f(matrix[i]*normal[0])+f(matrix[i+1]*normal[1]))) for i in (0,2)]
    shift=env(d,a,inv,mode)
    return [u+v*shift if coord=='continuous' else h(h(u)+(v*shift if coord=='fused' else h(v*shift))) for u,v in zip(uv,n)]
def axis(u):
    z=max(0,min(31,f(f(u)*32)-.5))
    i=math.floor(z)
    return i,min(31,i+1),math.floor((z-i)*256+.5)
def sample(words,uv):
    x0,x1,kx=axis(uv[0]);y0,y1,ky=axis(uv[1])
    weights=[(256-kx)*(256-ky),kx*(256-ky),(256-kx)*ky,kx*ky]
    pixels=[y0*32+x0,y0*32+x1,y1*32+x0,y1*32+x1]
    out=[]
    for c in range(4):
        terms=[]
        for p,w in zip(pixels,weights):
            a=words[4*p+c]; e=(a>>10)&31;m=(a&1023)+(1024 if e else 0)
            if m and w:terms.append((m*w,e-25 if e else -24,m.bit_length()+w.bit_length()-18+(e-25 if e else -24)))
        if not terms:out.append(0.);continue
        common=max(t[2] for t in terms)
        total=sum(v<<(s+1-common) if s+1>=common else v>>(common-s-1) for v,s,_ in terms)
        if not total:out.append(0.);continue
        e=total.bit_length()-1+common-17
        n=max(e,-14)-10-(common-17)
        rounded=(total+(1<<(n-1)))>>n if n>0 else total<<(-n)
        out.append(math.ldexp(rounded,max(e,-14)-10))
    return out
def point(c,x,y):
    name=c['name'].rsplit('-',1)[0]
    d=-16+(x+.5)/4+(.125 if name=='threshold' else 0)
    return d,[.375+(x+.5)/256,.4375+(y+.5)/32],[.75,-.5] if name=='normal' else [1,0],0 if name=='negative' else sat(.5-d/.25)
def stats_add(s,got,want):
    s['words']+=4;s['exact']+=sum(a==b for a,b in zip(got,want));s['maxAbs']=max(s['maxAbs'],*(abs(a-b) for a,b in zip(got,want)))
def run():
    cs=cases()
    assert json.loads((DATA/'cases.json').read_text())==cs
    rows=json.loads(gzip.decompress((DATA/'readbacks.json.gz').read_bytes()))
    assert [r['name'] for r in rows]==[c['name'] for c in cs]
    byname={r['name']:bytes.fromhex(r['first']) for r in rows}
    assert all(len(byname[r['name']])==2048 and r['first']==r['repeat'] for r in rows)
    for seed,b in enumerate(sources()):assert (DATA/f'source-{seed}.bin').read_bytes()==b
    for c in cs:
        if c['format']=='bgra8':
            for l,p in enumerate(c['sourceFiles']):
                sw,sh=c['sourceWidth']>>l,c['sourceHeight']>>l
                raw=bytes(v for y in range(sh) for x in range(sw) for v in ((x*13+y*7+c['seed']*31+l*19)%256,(y*255)//sh,(x*255)//sw,255))
                assert (DATA/p).read_bytes()==raw
    # Same seed simple baseline vs active perturbations, not different textures.
    changed={}
    for c in cs:
        name=c['name']
        if name.startswith('handoff'):
            if c['seed']==0:
                changed[name]=sum(a!=b for a,b in zip(struct.unpack('<1024H',byname[name]),struct.unpack('<1024H',byname[name[:-1]+'1'])))
        else:
            changed[name]=sum(a!=b for a,b in zip(struct.unpack('<1024H',byname[name]),struct.unpack('<1024H',byname['simple-'+str(c['seed'])])))
    assert all(v>0 for k,v in changed.items() if k.split('-')[0] in ('inner','outer','mixed','reverse','held','normal','threshold','handoff'))
    assert all(not any(byname[k]) for k in byname if k.startswith('negative-'))
    # Three envelope and UV candidates; four mix evaluation orders.
    results={};fixture=[]
    for c in cs:
        if c['format']!='half':continue
        raw=bytes.fromhex(c['uniform']);m=struct.unpack_from('<4f',raw,48)
        ia,ii,oa,oi,start,end=struct.unpack_from('<6f',raw,64)
        op=struct.unpack_from('<e',raw,240)[0]
        complex_=struct.unpack_from('<e',raw,256)[0]>0
        src=struct.unpack('<4096H',(DATA/c['sourceFiles'][0]).read_bytes())
        native=struct.unpack('<1024e',byname[c['name']])
        group=c['name'].rsplit('-',1)[0]
        for y in range(4):
            for x in range(64):
                d,uv,n,cov=point(c,x,y)
                w=h(op*h(sat(f(h(d)*f(1/f(end-start))+f(-start/f(end-start)))))) if complex_ and op>0 else 0
                if c['seed']==0:
                    fixture.append([d,*uv,*n,*m,ia,ii,oa,oi,start,end,op,int(complex_),cov,*[word(v) for v in [env(d,ia,ii,'separate'),*coordinates(d,uv,n,m,ia,ii,'separate','separate'),env(d,oa,oi,'separate'),*coordinates(d,uv,n,m,oa,oi,'separate','separate'),w]]])
                want=native[4*(y*64+x):4*(y*64+x)+4]
                for em in ('separate','fused','continuous'):
                    for co in ('separate','fused','continuous'):
                        a=sample(src,coordinates(d,uv,n,m,ia,ii,em,co) if complex_ else uv)
                        b=sample(src,coordinates(d,uv,n,m,oa,oi,em,co)) if complex_ and op>0 else a
                        a=[0 if i<3 and abs(v)<1678/16777216 else v for i,v in enumerate(a)]
                        b=[0 if i<3 and abs(v)<1678/16777216 else v for i,v in enumerate(b)]
                        for mix in ('separate','fused','float','weighted'):
                            v=[h(q+h(h(r-q)*w)) if mix=='separate' else h(q+h(r-q)*w) if mix=='fused' else h(q+(r-q)*w) if mix=='float' else h(h(q*h(1-w))+h(r*w)) for q,r in zip(a,b)] if complex_ and op>0 else a
                            got=[h(h(min(1,max(-.75,z/max(v[3],1678/16777216))))*cov) for z in v[:3]]+[cov] if cov else [0]*4
                            st=results.setdefault(group,{}).setdefault('/'.join((em,co,mix)),dict(words=0,exact=0,maxAbs=0))
                            stats_add(st,got,want)
    files={p.name:sha(p.read_bytes()) for p in sorted(DATA.iterdir()) if p.is_file() and p.name not in ('receipt.json','coordinates.json','coordinates.tsv','webgpu-apple.json','continuous-replay.json')}
    return dict(cases=len(cs),runs=2,repeatWords=len(cs)*1024,halfCases=36,reboundCases=16,changedWords=changed,candidates=results,files=files),fixture
if __name__=='__main__':
    result,fixture=run()
    if '--write' in sys.argv:
        (DATA/'receipt.json').write_text(json.dumps(result,indent=2)+'\n')
        (DATA/'coordinates.json').write_text(json.dumps(fixture,separators=(',',':'))+'\n')
    else:
        assert result==json.loads((DATA/'receipt.json').read_text())
        assert fixture==json.loads((DATA/'coordinates.json').read_text())
        assert (DATA/'coordinates.tsv').read_text()==''.join(' '.join(map(str,r))+'\n' for r in fixture)
    for g,r in result['candidates'].items():
        best=max(r,key=lambda k:r[k]['exact'])
        print(g,best,r[best])
    print('52 owned draws x 2; 53248 repeat words; 2304 coordinate references')
