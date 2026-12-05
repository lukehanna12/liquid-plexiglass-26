"""Independent dyadic edge equations and affine interpolation at final samples.

This reference is not a recovered GPU subpixel implementation. Differences
against continuous ideal edges are retained, including exact tie controls.
"""
import argparse, collections, gzip, hashlib, json, math, pathlib, struct, tempfile, subprocess, zipfile
from fractions import Fraction
from verify import E, ROOT, sha
from raster_cases import generate, template, BASE
SAMPLES={'1':[[.5,.5]],'4':[[.375,.125],[.875,.375],[.125,.625],[.625,.875]]}
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def h(x):return struct.unpack('<e',struct.pack('<e',x))[0]
def projected(c):
    a=list(struct.iter_unpack('<8f',bytes.fromhex(c['vertices'])))
    m=c['mvp'];w=c['width'];height=c['height']
    assert all(v[3]==1 and v[2]==0 for v in a)
    return [(float((Fraction(f(v[0]*m[0]+m[12]))+1)*w/2),
             float((1-Fraction(f(v[1]*m[5]+m[13])))*height/2),*v[4:]) for v in a]
def triangles(c):
    p=projected(c)
    for d in c['draws']:
        for i in range(0,len(d['indices']),3):
            a,b,z=(p[j] for j in d['indices'][i:i+3])
            area=(b[0]-a[0])*(z[1]-a[1])-(b[1]-a[1])*(z[0]-a[0])
            if area==0:continue
            if area<0:b,z=z,b;area=-area
            # Positions are exact dyadic words. Integer edge arithmetic
            # avoids a tolerance-dependent tie classifier.
            D=max([8]+[Fraction(x).denominator for v in (a,b,z) for x in v[:2]])
            pts=[tuple(int(Fraction(x)*D) for x in v[:2]) for v in (a,b,z)]
            edges=[]
            for (x,y),(u,v) in zip(pts,pts[1:]+pts[:1]):
                dx,dy=u-x,v-y
                edges.append((dx,dy,x,y,dy<0 or (dy==0 and dx>0),math.hypot(dx,dy)*D))
            sx=[((b[k]-a[k])*(z[1]-a[1])-(z[k]-a[k])*(b[1]-a[1]))/area for k in range(2,6)]
            sy=[((z[k]-a[k])*(b[0]-a[0])-(b[k]-a[k])*(z[0]-a[0]))/area for k in range(2,6)]
            yield dict(pts=pts,edges=edges,D=D,a=a,sx=sx,sy=sy,prefix=d['prefix'])
def interp(t,x,y):
    a=t['a'];return [a[k+2]+t['sx'][k]*(x-a[0])+t['sy'][k]*(y-a[1]) for k in range(4)]
def raster(c,samples):
    w,hh=c['width'],c['height'];n=w*hh
    counts=[0]*n;last=[None]*n;near=[False]*n;tie=[False]*n
    for t in triangles(c):
        D=t['D'];edges=t['edges'];pts=t['pts']
        xs=[p[0]/D for p in pts];ys=[p[1]/D for p in pts]
        # Enlarge only the search window, not coverage itself.
        for y in range(max(0,math.floor(min(ys))-1),min(hh,math.ceil(max(ys))+1)):
            for x in range(max(0,math.floor(min(xs))-1),min(w,math.ceil(max(xs))+1)):
                j=y*w+x
                for ox,oy in samples:
                    X=x*D+int(ox*D);Y=y*D+int(oy*D)
                    v=[dx*(Y-ey)-dy*(X-ex) for dx,dy,ex,ey,_,_ in edges]
                    d=[q/e[5] for q,e in zip(v,edges)]
                    # Explicit sensitivity classification, not a hardware bound.
                    if min(d)>=-1/16 and any(abs(z)<=1/16 for z in d):near[j]=True
                    if min(v)>=0 and 0 in v:tie[j]=True
                    if all(q>0 or (q==0 and e[4]) for q,e in zip(v,edges)):
                        counts[j]+=1;last[j]=t
    return counts,last,near,tie
def unpack(fmt,b):return list(struct.iter_unpack('<'+fmt,b))
def reference():
    cases=generate();assert json.loads((E/'raster-cases.json').read_text())==cases
    assert (E/'shadow-template.bin').read_bytes()==template(True)
    z=zipfile.ZipFile(E/'raster-readbacks.zip');assert z.testzip() is None
    assert json.loads(z.read('samples.json'))==SAMPLES
    hashes={p:sha(z.read(p)) for p in sorted(z.namelist())}
    report=[];portable=[];fragments=[]
    for c in cases:
        name=c['name'];w=c['width'];n=w*c['height'];row={'name':name,'pixels':n}
        def raw(s):return z.read(name+'-'+s+'.bin')
        expected=set([name+'-'+s+'.bin' for s in ['owned-0','owned-1','owned-2','owned-3','native1-0','native4-0','owned4-0']])
        if name.startswith('mesh'):expected|={name+'-glass0-0.bin',name+'-glass1-0.bin'}
        assert expected<=set(hashes)
        ref1=None
        for k,samples in SAMPLES.items():
            count,last,near,tie=raster(c,samples)
            native=[v[0] for v in unpack('e',raw('native'+k+'-0'))]
            owned=raw('owned-2' if k=='1' else 'owned4-0')
            assert owned==raw('native'+k+'-0') and len(native)==n
            wrong=[i for i,v in enumerate(native) if v!=count[i]/len(samples)]
            row['coverage'+k]=dict(matches=n-len(wrong),mismatches=len(wrong),nearEdge=sum(near[i] for i in wrong),ties=sum(tie),tieMismatches=sum(tie[i] for i in wrong),farMismatches=sum(not near[i] for i in wrong),coveredSamples=round(sum(native)*len(samples)),overlapPixels=sum(v>1 for v in native))
            if k=='1':ref1=count,last,near,native
        count,last,near,native=ref1
        vals=unpack('4f',raw('owned-0'));der=unpack('4f',raw('owned-1'));non=unpack('4f',raw('owned-3'))
        assert len(vals)==len(der)==len(non)==n
        # All uniquely covered interior points, including held-out transforms.
        # Nonlinear product derivative: evaluate candidate quad lanes from the
        # same primitive (including helper lanes), not adjacent primitives.
        maxv=maxd=0.;good=0;nl=collections.Counter();checks=[]
        fr=[]
        for i,t in enumerate(last):
            if t is None or count[i]!=1 or native[i]!=1 or near[i]:continue
            x=i%w;y=i//w;v=interp(t,x+.5,y+.5)
            assert all(math.isfinite(q) for q in vals[i]+der[i]+non[i])
            maxv=max(maxv,*[abs(a-b) for a,b in zip(v,vals[i])])
            dd=t['sx'][:2]+t['sy'][:2];maxd=max(maxd,*[abs(a-b) for a,b in zip(dd,der[i])]);good+=1
            qx=x-x%2;qy=y-y%2
            q=[interp(t,qx+j%2+.5,qy+j//2+.5) for j in range(4)]
            p=[h(f(f(a[0])*f(a[1]))) for a in q]
            dx=h(p[(y%2)*2+1]-p[(y%2)*2]);dy=h(p[2+x%2]-p[x%2])
            dcx=h(p[1]-p[0]);dcy=h(p[2]-p[0])
            fine=(p[(y%2)*2+x%2],dx,dy,h(abs(dx)+abs(dy)))
            coarse=(fine[0],dcx,dcy,h(abs(dcx)+abs(dcy)))
            nl['samples']+=1;nl['discriminating']+=fine!=coarse
            nl['fineExact']+=tuple(non[i])==fine;nl['coarseExact']+=tuple(non[i])==coarse
            nl['neitherExact']+=tuple(non[i]) not in (fine,coarse)
            # Portable replay uses all strict-interior points; stored expectations
            # rounded only for transport, not as native finite ground truth.
            checks.append([i,*v,*dd])
            if name.startswith(('mesh-face-','mesh-shadow-')):
                # No inferred helper-quad choice: both width candidates retained.
                fr.append([i,t['prefix'],v,q])
        row['interpolation']=dict(interior=good,maxAbsMicro=math.ceil(maxv*1e6),derivativeMaxAbsMicro=math.ceil(maxd*1e6),nonlinear=dict(nl))
        if name.startswith(('mesh-face-','mesh-shadow-')):
            g0=unpack('4e',raw('glass0-0'));g1=unpack('4e',raw('glass1-0'))
            assert all(math.isfinite(a) for q in g0+g1 for a in q)
            row['glass']=dict(nonzeroAlpha=sum(q[3]!=0 for q in g0),seedChanged=sum(a!=b for a,b in zip(g0,g1)),negativeOnly=c['shadow'])
            for i,p,v,q in fr:fragments.append([name,i,p,v,q,list(g0[i]),list(g1[i])])
        if name.startswith('mesh') and 'glass' not in row:
            g0=unpack('4e',raw('glass0-0'));g1=unpack('4e',raw('glass1-0'))
            assert all(math.isfinite(a) for q in g0+g1 for a in q)
            row['glass']=dict(nonzeroAlpha=sum(q[3]!=0 for q in g0),seedChanged=sum(a!=b for a,b in zip(g0,g1)),negativeOnly=c['shadow'])
        # Restrict independent WebGPU qualification to a declared representative subset.
        if name in ['mesh-0-64','mesh-4-64','mesh-17-64','mesh-17-128','mesh-20-64','mesh-22-64','ties-half','ties-eighth']:
            portable.append(dict(case=c,coverage=count,sensitive=near,checks=checks))
        report.append(row)
    assert len(hashes)==294
    assert sum(r['glass']['nonzeroAlpha'] for r in report if r.get('glass',{}).get('negativeOnly'))>0
    assert sum(r['interpolation']['nonlinear'].get('discriminating',0) for r in report)>0
    return report,portable,fragments,hashes
def gzjson(a):
    return (json.dumps(a,separators=(',',':'),allow_nan=False)+'\n').encode()
def main():
    p=argparse.ArgumentParser();p.add_argument('--retain',nargs=2,type=pathlib.Path);p.add_argument('--live',action='store_true');a=p.parse_args()
    if a.retain:
        u,v=a.retain;files=sorted(u.glob('*'));assert len(files)==294
        with zipfile.ZipFile(E/'raster-readbacks.zip','w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
            for f in files:
                b=f.read_bytes();assert b==(v/f.name).read_bytes(),f
                i=zipfile.ZipInfo(f.name);i.compress_type=zipfile.ZIP_DEFLATED;z.writestr(i,b,compresslevel=9)
    report,portable,fragments,hashes=reference()
    src=['native/mesh/'+p for p in ['Raster.swift','Raster.metal','raster_cases.py','raster_verify.py']]
    r=dict(schema='lp26-mesh-raster-v1',target='25F80 / Apple M2',processRepeats=2,files=hashes,sourceHashes={p:sha((ROOT/p).read_bytes()) for p in src},
           templateSHA256=sha(BASE.read_bytes()),shadowTemplateSHA256=sha(template(True)),casesSHA256=sha((E/'raster-cases.json').read_bytes()),portableSHA256=sha(gzjson(portable)),fragmentSHA256=sha(gzjson(fragments)),samples=SAMPLES,cases=report,
           scope='Actual native vertex coverage + owned interpolation/derivatives; actual no-bleed fragment with captured CPU vertex/index/prefix and explicit diagnostic projection/suffix. Independent ideal dyadic raster reference; not native compositor draw-time lineage or exact GPU arithmetic.')
    if a.retain:
        (E/'raster-receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        for name,obj in [('portable-raster',portable),('fragment-replay',fragments)]:
            (E/(name+'.json.gz')).write_bytes(gzip.compress(gzjson(obj),mtime=0))
    else:
        assert r==json.loads((E/'raster-receipt.json').read_text())
        for name,obj in [('portable-raster',portable),('fragment-replay',fragments)]:
            assert gzip.decompress((E/(name+'.json.gz')).read_bytes())==gzjson(obj)
    if a.live:
        assert subprocess.check_output(['sw_vers','-buildVersion'],text=True).strip()=='25F80'
        assert subprocess.check_output(['sysctl','-n','machdep.cpu.brand_string'],text=True).strip()=='Apple M2'
        with tempfile.TemporaryDirectory(prefix='lp26-raster-') as tmp:
            t=pathlib.Path(tmp)
            subprocess.run(['xcrun','metal','-fno-fast-math','-c',str(ROOT/'native/mesh/Raster.metal'),'-o',str(t/'r.air')],check=True)
            subprocess.run(['xcrun','metallib',str(t/'r.air'),'-o',str(t/'r.metallib')],check=True)
            subprocess.run(['xcrun','swiftc','-module-cache-path',str(t/'cache'),str(ROOT/'native/mesh/Raster.swift'),'-o',str(t/'probe')],check=True)
            for repeat in range(2):
                d=t/str(repeat);d.mkdir()
                subprocess.run([str(t/'probe'),str(t/'r.metallib'),str(E/'raster-cases.json'),str(d),str(BASE),str(E/'shadow-template.bin')],check=True,stdout=subprocess.DEVNULL,timeout=120)
                assert {p.name:sha(p.read_bytes()) for p in d.iterdir()}==hashes
    for row in report:print(json.dumps(row))
if __name__=='__main__':main()
