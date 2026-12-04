"""Independent mounted shape route, exact readback geometry, and filter handoff."""
import collections,gzip,hashlib,json,math,struct,sys
from pathlib import Path
P=Path(__file__).resolve().parents[1]/'evidence/qualification/native-mounted-shape'
F=lambda x:struct.unpack('>f',struct.pack('>f',x))[0]
W=lambda x:struct.pack('>d',x).hex()
words=lambda v:','.join(map(W,v))
names=['rectangle','capsule','circle','continuous','circular','uneven','triangle']
fields=['inputInnerRefractionAmount','inputInnerRefractionHeight','inputBleedAmount','inputBleedHeight','inputShadowAmount','inputShadowHeight','inputBlurRadius','inputRefractionDistance0','inputRefractionDistance1']
paths=['0','0/0','0/1','0/1/0','0/1/0/0','0/1/0/1','0/1/0/1/0','0/1/0/1/0/0','0/1/0/1/0/0/0','0/1/0/1/0/0/0/0','0/1/0/1/1','0/1/0/1/2','0/1/0/1/2/0']
classes=['NSViewBackingLayer','CALayer','CALayer','SwiftUI.SDFLayer','CALayer','CALayer','CABackdropLayer','CASDFLayer','CALayer','CASDFElementLayer','SDFPortalLayer','CASDFLayer','SDFPortalLayer']
def shape_bounds(shape,size):
    w,h=size;d=min(size)
    return [(w-d)/2,(h-d)/2,d,d] if shape==2 else [0,0,F(w),F(h)] if shape>=5 else [0,0,w,h]
def project(rect,t):
    x,y,w,h=rect;a,b,c,d,tx,ty=t
    v=[(a*u+c*v+tx,b*u+d*v+ty) for u in (x,x+w) for v in (y,y+h)]
    l=min(p[0] for p in v);top=min(p[1] for p in v)
    return [l,top,max(p[0] for p in v)-l,max(p[1] for p in v)-top]
def transformed_bounds(shape,size,t,s):
    a,b,c,d,x,y=t;det=a*d-b*c
    u,v,k,l=d/det,-b/det,-c/det,a/det
    it=[u,v,k,l,-(u*x+k*y),-(v*x+l*y)]
    q=project(project([0,0,*size],t),it)
    R=lambda x:math.floor(x+.5)
    left=R(q[0]*s)/s;top=R(q[1]*s)/s
    right=R((q[0]+q[2])*s)/s;bottom=R((q[1]+q[3])*s)/s
    z=project(project([left,top,right-left,bottom-top],t),it)
    if shape==2:
        d=min(z[2:]);z=[z[0]+(z[2]-d)/2,z[1]+(z[3]-d)/2,d,d]
    if shape>=5:z=list(map(F,z))
    return z
def f32word(x):return struct.unpack('>I',struct.pack('>f',x))[0]
def scalar_values(style,b,s):
    d=min(b[2:]);r=style=='regular'
    return [max(-60,(-.8 if r else -1)*d),min(20,(.25 if r else .36)*d),.35*d if r else 0,.35*d if r else 0,min(75,.625*d),.4*d,min(4,max(2,2+((d-48)/112)*2)) if r else min(10,max(5,5+((d-48)/72)*5)),-1,1/s-1]
def main():
    d=json.loads((P/'receipt.json').read_text());assert d['target']=='25F80 / Apple M2'
    for k,v in d['sources'].items():assert hashlib.sha256((P/k).read_bytes()).hexdigest()==v
    counts=collections.Counter();rows=[];affines=[];metadata=[];projections=[];err=0.;analyticErr=0.;triangleErr=0.;batches={}
    for name,batch in d['batches'].items():
        data=(P/batch['path']).read_bytes();assert hashlib.sha256(data).hexdigest()==batch['sha256']
        samples=[json.loads(l) for l in gzip.decompress(data).splitlines()];batches[name]=samples
        for q in samples:
            assert not q['active'] and not q['key']
            shape=q['shape'];style=q['style'];radius=q['radius'];s=q['scale'];g=q['graph'];counts[name]+=1
            assert [x['path'] for x in g]==paths
            assert [('SDFPortalLayer' if x['class'].endswith('SDFPortalLayer') else x['class']) for x in g]==classes
            assert [[f['type'] for f in x['filters']] for x in g]==[[],[],[],[],[],[],['glassBackground'],[],[],[],[],['vibrantColorMatrix'],[]]
            assert [g[i]['extra']['name'] for i in (6,7,10,11)]==['@0','@0','@1','@2']
            assert g[6]['filters'][0]['inputs']['inputSourceSublayerName']=='@0'
            assert g[7]['extra']['effect']=='CASDFOutputEffect' and g[11]['extra']['effect']=='CASDFKeyFillHighlightEffect'
            counts['topology']+=1
            layout=g[2]['model']['bounds'][2:];bounds=g[6]['model']['bounds'];e=g[9];f=g[6]['filters'][0]['inputs'];a=shape_bounds(shape,layout)
            transformed=name in ('affineDiscovery','affineHeldOut','affineIndependent')
            if not transformed:
                err=max(err,*[abs(x-y) for x,y in zip(a,bounds)])
                assert list(map(F,a[2:]))==list(map(F,bounds[2:]))
                assert all(abs(x-y)<=1e-12 for x,y in zip(a,bounds))
                counts['static']+=1
            else:
                counts['transformed']+=1
                m=g[2]['model'];t=[m['transform'][j] for j in (0,1,4,5)]+m['position']
                z=transformed_bounds(shape,layout,t,s)
                if shape==6:
                    assert z[:2]==bounds[:2]
                    assert all(abs(f32word(x)-f32word(y))<=1 for x,y in zip(z[2:],bounds[2:]))
                    if z!=bounds:counts['triangleResidualContexts']+=1
                    triangleErr=max(triangleErr,*[abs(x-y) for x,y in zip(z,bounds)])
                elif shape==5:assert words(z)==words(bounds)
                else:
                    analyticErr=max(analyticErr,*[abs(x-y) for x,y in zip(z,bounds)])
                    assert all(abs(x-y)<=1e-10 for x,y in zip(z,bounds))
                projections.append(' '.join([names[shape],words(layout),words(t),W(s),words(bounds)]))
            d0=min(bounds[2:]);v=scalar_values(style,bounds,s)
            assert words(v)==words([f[k] for k in fields])
            if shape>=5:
                if not transformed:assert words(a)==words(bounds)
                assert list(map(F,bounds))==bounds
                x,y,w,h=bounds
                pos=[math.floor(x-8),math.floor(y-8)]
                eb=[0,0,math.ceil(x+w+8)-pos[0],math.ceil(y+h+8)-pos[1]];r=0.;mode='contents';one=-v[1];zero=8
                counts['contents']+=1
            else:
                eb=[0,0,*bounds[2:]];pos=bounds[:2];r=0. if shape==0 else d0/2 if shape in (1,2) else min(radius,d0/2);mode='bounds';one=1;zero=0
                counts['bounds']+=1
            assert words(eb)==words(e['model']['bounds']) and words(pos)==words(e['model']['position']) and W(r)==W(e['model']['radius'])
            assert e['extra']['mode']==mode and e['extra']['operation']=='union' and e['extra']['hitTestsAsFill'] is True
            assert W(one)==W(e['extra']['contentsOneValueDistance']) and W(zero)==W(e['extra']['contentsZeroValueDistance'])
            curve='continuous' if shape in (1,3) else 'circular'
            if 'curve' in e:
                assert e['curve']==curve;counts['curves']+=1
            if name=='contentMetadata':
                md=e['extra']['ownedContentMetadata']
                if shape>=5:
                    assert md is not None
                    assert md['width']==2*eb[2] and md['height']==2*eb[3] and md['bytesPerRow']==8*eb[2]
                    assert md['bitsPerComponent']==10 and md['bitsPerPixel']==32 and md['alphaInfo']==6 and md['colorSpace']=='kCGColorSpaceSRGB'
                    metadata.append(' '.join([words(eb[2:]),str(md['width']),str(md['height']),str(md['bytesPerRow'])]))
                    counts['contentImages']+=1
                else:
                    assert md is None;counts['noContentImage']+=1
            rows.append(' '.join([names[shape],style,W(radius),W(s),words(layout) if not transformed else '-',words(bounds),words(eb),words(pos),W(r),W(one),W(zero),mode,curve,words(v)]))
    for name in ('affineDiscovery','affineHeldOut'):
        for i,q in enumerate(batches[name]):
            g=q['graph'];m=g[2]['model'];w=m['bounds'][2]
            a,b,c,d,tx,ty=q['affine'];rtl=q['rtl']
            if name=='affineHeldOut':
                z=batches['affineIdentity'][i]
                assert all(q[k]==z[k] for k in ('shape','scale','width','size','cx','cy','rtl'))
                assert m['bounds']==z['graph'][2]['model']['bounds']
                X,Y=z['graph'][2]['model']['position']
            else:
                s=q['scale'];x=280-q['cx']-q['width']/2 if rtl else q['cx']-q['width']/2
                y=q['cy']-q['size']/2
                X=math.floor(x*s+.5)/s;Y=math.floor(y*s+.5)/s
            lanes=[a,-b if rtl else b,-c if rtl else c,d]
            mat=[lanes[0],lanes[1],0,0,lanes[2],lanes[3],0,0,0,0,1,0,0,0,0,1]
            pos=[X+(w-(a*w+tx)),Y+(w*b+ty)] if rtl else [X+tx,Y+ty]
            # Zero sign in CATransform3D storage is not semantically distinct.
            assert mat==m['transform'] and words(pos)==words(m['position'])
            assert all(e['model']['transform']==[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1] for j,e in enumerate(g) if j!=2)
            affines.append(' '.join([str(int(rtl)),words(q['affine']),words([X,Y]),W(w),words([0. if v==0 else v for v in lanes]),words(pos)]))
            counts['affines']+=1
    for q in batches['affineIndependent']:
        a,b,c,d,tx,ty=q['affine'];rtl=q['rtl']
        assert q['graph'][2]['model']['transform']==[a,-b if rtl else b,0,0,-c if rtl else c,d,0,0,0,0,1,0,0,0,0,1]
    assert counts=={'discovery':105,'heldOut':140,'affineDiscovery':60,'affineHeldOut':112,'affineIdentity':112,'contentMetadata':50,'affineIndependent':84,'topology':663,'static':407,'transformed':256,'bounds':461,'contents':202,'curves':558,'contentImages':20,'noContentImage':30,'affines':172,'triangleResidualContexts':7},counts
    for name,items in [('replay.tsv',rows),('affine.tsv',affines),('content.tsv',metadata),('projection.tsv',projections)]:
        out='\n'.join(items)+'\n';p=P/name
        if '--generate' in sys.argv:p.write_text(out)
        else:assert p.read_text()==out
    print(json.dumps({'counts':dict(counts),'maxStaticBoundsResidual':err,'maxTransformedAnalyticResidual':analyticErr,'maxTriangleResidual':triangleErr,'exactScalarFields':len(rows)*9,'exactElementFields':len(rows)*9,'exactAffineFields':len(affines)*6}))
if __name__=='__main__':main()
