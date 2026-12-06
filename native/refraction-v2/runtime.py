"""Generate finite-point consumer fixtures from immutable native readbacks.
The explicit distance and coverage operands are the independently discriminated
straight-edge replay, not a new automatic geometry or derivative producer.
"""
import json,gzip,struct,sys
import paired as p
import causal as c
import lod
import bgra
def fixtures(bgra_only=False):
    out=[]
    old={r['name']:r['first'] for r in json.loads(gzip.decompress((p.OLD/'readbacks.json.gz').read_bytes()))}
    sets=[(p.OLD,[r for r in p.cases() if r['format']=='half'],old,True),
          (lod.D,lod.cases(),{r[0]:r[1] for r in json.loads(gzip.decompress((lod.D/'readbacks.json.gz').read_bytes()))},False),
          (p.D,[r for r in p.generate() if r['name'].endswith(('-original',))],{r['name']:r['first'] for r in json.loads(gzip.decompress((p.D/'readbacks.json.gz').read_bytes()))},False)]
    if bgra_only:
        sets=[(bgra.D,bgra.cases(),{r[0]:r[1] for r in json.loads(gzip.decompress((bgra.D/'readbacks.json.gz').read_bytes()))},False)]
    for root,cases,raw,all_ in sets:
        for case in cases:
            name=case['name'];word=struct.unpack('<1024H',bytes.fromhex(raw[name]))
            want=struct.unpack('<1024e',bytes.fromhex(raw[name]))
            out.append('C\t'+name+'\t'+case['uniform']+'\t'+','.join(str((root/x).relative_to(p.ROOT)) for x in case['sourceFiles']))
            for y in range(4):
                for x in range(64):
                    j=(y*64+x)*4
                    if not all_ and want[j+3]!=1:continue
                    rawD,uv,n=p.point(case,x,y);d=c.distance(rawD)
                    prev=-16+(x//2*2+.5)/4+(.125 if name.startswith('threshold-') else 0)
                    width=p.h(abs(c.distance(prev+.25)-c.distance(prev)))
                    cov=0 if name.startswith('negative-') else p.h(p.sat(p.f(p.h(-d/max(width,c.EPS))+.5))) if all_ else 1
                    assert cov==want[j+3]
                    out.append('P\t'+'\t'.join(map(str,[*uv,*n,d,cov,*word[j:j+4]])))
    return ('\n'.join(out)+'\n').encode()
if __name__=='__main__':
    for is_bgra in (False,True):
        path=p.D/('runtime-bgra.tsv' if is_bgra else 'runtime.tsv');data=fixtures(is_bgra)
        if '--write' in sys.argv:path.write_bytes(data)
        else:assert data==path.read_bytes()
        print(path.name,'runtime cases',data.count(b'C\t'),'points',data.count(b'P\t'),'words',4*data.count(b'P\t'))
