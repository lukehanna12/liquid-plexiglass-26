"""Frozen design: captured finite mesh lanes + separately labelled synthetic ties.
Projection is declared, never recovered from pixel results. No geometry raster cache.
"""
import json,math,struct,pathlib
from verify import E,ROOT
BASE=ROOT/'evidence/oracle/model/primary_evidence/target_gpu/direct_samples/base_uniform.bin'
def template(shadow=False):
    b=bytearray(BASE.read_bytes())
    if shadow:
        # Explicit diagnostic shadow-only inputs, not automatic native suffix.
        for k,v in [(76,.25),(156,.75)]:struct.pack_into('<f',b,48+k,v)
        for k,v in [(190,.75),(134,.125),(142,.25),(150,.375)]:struct.pack_into('<e',b,48+k,v)
    return bytes(b)
def generate():
    rows=json.loads((E/'replay.json').read_text())
    out=[]
    def add(name,rs,n,span,only=None,shadow=False):
        vertices=[];draws=[]
        for r in rs:
            b=len(vertices);vertices+=r['vertices']
            draws += [dict(indices=[i+b for i in d['indices']],prefix=d['prefix']) for k,d in enumerate(r['draws']) if only is None or k==only]
        p=[struct.unpack('<8f',bytes.fromhex(a)) for a in vertices]
        assert all(a[2]==0 and a[3]==1 for a in p)
        ox,oy=[math.floor((min(a[i] for a in p)+max(a[i] for a in p)-span)/2) for i in (0,1)]
        m=[2/span,0,0,0,0,2/span,0,0,0,0,1,0,-1-2*ox/span,-1-2*oy/span,0,1]
        out.append(dict(name=name,vertices=''.join(vertices),draws=draws,mvp=m,width=n,height=n,shadow=shadow,origin=[ox,oy],span=span,
                        witnesses=[[r['case'],r['invocation']] for r in rs],drawOnly=only))
    for case,n,span in [(0,64,64),(4,64,64),(7,64,64),(9,64,128),(13,64,16),(16,64,64),(17,64,256),(17,128,256),(19,64,128),(20,64,256),(21,64,256),(22,64,16),(23,64,256),(24,64,64),(25,64,64)]:
        add(f'mesh-{case}-{n}',[r for r in rows if r['case']==case],n,span)
    for case,n,span in [(0,64,64),(0,128,64),(4,64,64),(13,64,16),(17,64,256),(17,128,256),(22,64,16),(24,64,64)]:
        rs=[r for r in rows if r['case']==case]
        add(f'mesh-face-{case}-{n}',rs,n,span,0)
        add(f'mesh-shadow-{case}-{n}',rs,n,span,1,True)
    # Exact half-pixel, eighth-pixel, reversed winding, shared edges,
    # coincident triangles (overlap count) and zero area controls.
    for label,shift in [('half',.5),('eighth',.125)]:
        coords=[(4+shift,4+shift),(24+shift,4+shift),(24+shift,24+shift),(4+shift,24+shift),
                (12+shift,12+shift),(30+shift,12+shift),(20+shift,29+shift)]
        vv=[struct.pack('<8f',x,y,0,1,x*.25-y*.125,y*.5+x*.0625,x/32,y/32).hex() for x,y in coords]
        out.append(dict(name='ties-'+label,vertices=''.join(vv),draws=[dict(indices=[0,1,2,2,3,0,6,5,4,0,0,1],prefix='00'*48)],
                        mvp=[1/16,0,0,0,0,-1/16,0,0,0,0,1,0,-1,1,0,1],width=32,height=32,shadow=False,origin=[0,0],span=32,witnesses=[],drawOnly=None))
    return out
if __name__=='__main__':
    (E/'raster-cases.json').write_text(json.dumps(generate(),separators=(',',':'))+'\n')
    (E/'shadow-template.bin').write_bytes(template(True))
