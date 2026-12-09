"""Explicit exported native field and gradient route; not the control's specialized provider."""
import gzip,hashlib,json,struct,math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-explicit-field-producer-v1'
def require(v,m):
    if not v:raise ValueError(m)
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def word(x):return struct.unpack('<H',struct.pack('<e',x))[0]
def val(x):return struct.unpack('<e',struct.pack('<H',x))[0]
def half(x):return val(word(x))
def sha(b):return hashlib.sha256(b).hexdigest()
def main():
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    require(len(rows)==24 and len({r['case']['name'] for r in rows})==24,'coverage')
    fieldwords=gradwords=separate=degenerate=edge=0
    field_zero=grad_zero=0;details=[];fixtures=[]
    f_ir=(E/'sdf_gen_field_lph.ll').read_text();g_ir=(E/'sdf_gen_gradients_lph.ll').read_text()
    for x in ['%24 = fcmp fast olt float %12, %23','%29 = tail call fast float @air.fast_sqrt.f32(float %28)','%38 = fsub fast float %37, %36','%43 = fptrunc float %42 to half']:
        require(x in f_ir,'field AIR')
    for x in ['%33 = fsub fast float %22, %17','%35 = fsub fast float %27, %32','%38 = tail call fast float @air.fast_rsqrt.f32(float %37)','%54 = fmul fast <2 x half> %53, %49','%59 = fadd fast <2 x half> %54, %58']:
        require(x in g_ir,'gradient AIR')
    for r in rows:
        c=r['case'];w,h=c['width'],c['height'];t,offset,s,b=map(f,c['u']);gs,gb,ns,nb=map(f,c['g'])
        require(offset==0 and w==24 and h==16,'explicit domain')
        require(r['a_field']==r['b_field'] and r['a_gradient']==r['b_gradient'],'repeatability')
        act=list(struct.iter_unpack('<4H',bytes.fromhex(r['a_field'])));ag=list(struct.iter_unpack('<4H',bytes.fromhex(r['a_gradient'])))
        alpha=list(map(val,c['image'][3::4]));coords=list(zip(c['coords'][::2],c['coords'][1::2]));field=[val(x[0]) for x in act]
        require(len(act)==len(ag)==len(alpha)==len(coords)==w*h,'dimensions')
        gd=sd=0
        for i,(sx,sy) in enumerate(coords):
            x,y=i%w,i//w
            require(0<=sx<w and 0<=sy<h,'seed bounds')
            d=(-1 if alpha[i]>t else 1)*math.hypot(x-sx,y-sy)
            z=f(f(f(f(d)+.5)-alpha[sy*w+sx])*s)+b
            want=(word(f(z)),0,0,0x3c00)
            for expected,actual in zip(want,act[i]):
                if expected!=actual:
                    require(expected&0x7fff==actual&0x7fff==0,'field mismatch')
                    field_zero+=1
            fieldwords+=4
            fixtures.append(("f",x,y,sx,sy,c["image"][i*4+3],c["image"][(sy*w+sx)*4+3],t,s,b,*act[i]))
            if not(0<x<w-1 and 0<y<h-1):edge+=1;continue
            dx=field[i+1]-field[i-1];dy=field[i-w]-field[i+w];l=math.hypot(dx,dy)
            if l==0:degenerate+=1;continue
            n=[half(dx/l),half(dy/l)]
            want=(word(f(f(gs*field[i])+gb)),*(word(half(ns)*z+half(nb)) for z in n),0x3c00)
            alternative=(want[0],*(word(half(half(ns)*z)+half(nb)) for z in n),want[3])
            for expected,actual,alt in zip(want,ag[i],alternative):
                if expected!=actual:
                    require(expected&0x7fff==actual&0x7fff==0,'gradient mismatch')
                    grad_zero+=1
                if alt!=actual and not alt&0x7fff==actual&0x7fff==0:sd+=1
            gd+=4;gradwords+=4
            fixtures.append(("g",act[i][0],act[i-1][0],act[i+1][0],act[i-w][0],act[i+w][0],gs,gb,ns,nb,*ag[i]))
        separate+=sd;details.append(dict(name=c['name'],fieldWords=w*h*4,gradientWords=gd,separateNormalResiduals=sd))
    require(fieldwords==36864 and gradwords==29552 and separate==153 and degenerate==4,'expected comparisons')
    text=''.join('\t'.join(map(str,r))+'\n' for r in fixtures).encode()
    receipt=dict(fixtureSHA256=sha(text),cases=len(rows),fieldWords=fieldwords,gradientWords=gradwords,fieldSignedZeroDifferences=field_zero,gradientSignedZeroDifferences=grad_zero,separateNormalResiduals=separate,degenerateGradientSamples=degenerate,excludedEdgeSamples=edge,details=details,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in sorted(E.iterdir()) if p.name not in ('receipt.json','points.tsv')})
    import sys
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n');(E/'points.tsv').write_bytes(text)
    else:require(json.loads(p.read_text())==receipt and (E/'points.tsv').read_bytes()==text,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('details','sourceHashes')})
if __name__=='__main__':main()
