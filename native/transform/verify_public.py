"""Owned public affine composition and mounted coordinate observations only.

No private caller records or instruction verification is performed here.
"""
import argparse,gzip,hashlib,json,pathlib,struct,subprocess,tempfile
from cases import I,public_cases,mul,fma
ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=ROOT/'evidence/qualification/native-transform-source'
MOUNTED=[('discovery',60),('heldout',240),('confirmation',120)]
PUBLIC=[('public-discovery',923027,4096),('public-confirm',4913691,8192)]
def sha(b):return hashlib.sha256(b).hexdigest()
def word(x):return struct.pack('>d',x).hex()
def val(x):return struct.unpack('>d',bytes.fromhex(x))[0]
def words(v):return ','.join(map(word,v))
def read(batch,side):
    a=gzip.decompress((DATA/f'{batch}-{side}.jsonl.gz').read_bytes())
    return a,[json.loads(l) for l in a.splitlines()]
def apply(t,p):
    a,b,c,d,tx,ty=t;x,y=p
    return [fma(a,x,c*y)+tx,fma(b,x,d*y)+ty]
def wrapper(t,origin,w,rtl):
    a,b,c,d,tx,ty=t
    return [a,-b if rtl else b,-c if rtl else c,d,
            origin[0]+(w-(a*w+tx) if rtl else tx),
            origin[1]+(w*b+ty if rtl else ty)]
def adjacent(stages,origin,w,rtl):
    combined=I;local=[0.,0.];p=origin;discarded=0
    for t in stages:
        a,b,c,d,_,_=t
        if a*d-b*c==0:
            discarded+=1;continue
        p=apply(wrapper(t,origin,w,rtl),local)
        local=apply(wrapper(t,[0.,0.],w,rtl),local)
        combined=mul(combined,t)
    return [v+0. for v in wrapper(combined,[0.,0.],w,rtl)[:4]]+p,discarded
def affine(layer):
    t=list(map(val,layer['transform']))
    assert [t[i] for i in [2,3,6,7,8,9,10,11,14,15]]==[0,0,0,0,0,0,1,0,0,1]
    return [t[i] for i in [0,1,4,5,12,13]]
def convert(p,layer):
    x,y,w,h=map(val,layer['bounds']);ax,ay=map(val,layer['anchor']);pos=list(map(val,layer['position']))
    q=apply(affine(layer),[p[0]-x-ax*w,p[1]-y-ay*h])
    return [q[0]+pos[0],q[1]+pos[1]]
def compute():
    receipt=dict(target='25F80 / Apple M2',scope='Owned public CoreGraphics and inactive SwiftUI model layer geometry; no private caller/clip/execution qualification',batches={})
    public=[];mounted=[];coordinates=[]
    for b,seed,count in PUBLIC:
        a,cs=read(b,'inputs');raw,ns=read(b,'native')
        assert len(cs)==len(ns)==count and cs==list(public_cases(seed,count))
        for i,(c,n) in enumerate(zip(cs,ns)):
            assert c['id']==n['id']==i
            assert words(mul(c['a'],c['b']))==','.join(n['concatenated'])
            assert words(apply(c['a'],c['p']))==','.join(n['applied'])
            public.append('\t'.join([b,str(i),words(c['a']),words(c['b']),words(c['p']),','.join(n['concatenated']),','.join(n['applied'])]))
        receipt['batches'][b]=dict(contexts=count,exact_words=count*8,input_sha256=sha(a),native_sha256=sha(raw))
    for b,count in MOUNTED:
        a,cs=read(b,'inputs');raw,ns=read(b,'native')
        assert len(cs)==len(ns)==count
        s=dict(contexts=count,matrix_words=0,position_words=0,max_position_error=0.,position_residuals=[],discarded_modifiers=0,point_words=0,point_total=0,max_point_error=0.,clip_rows=0,clip_point_words=0,max_clip_point_error=0.,equivalent_direct_nested_exact_rows=0,direct_nested_max_error=0.,direct_nested_residuals=[])
        for i,(c,n) in enumerate(zip(cs,ns)):
            assert c['id']==n['id']==i and not any(n[k] for k in ('active','key','main')) and val(n['backingScale'])==2.
            j,k=divmod(i,5);base=ns[j*5]['graph'][2]
            origin=list(map(val,base['position']));w=val(base['bounds'][2])
            stages=[c['inner'],c['outer']] if k==3 else [c['outer']] if k==4 else [c['inner']]
            p,discard=adjacent(stages,origin,w,c['rtl'])
            q=affine(n['graph'][2])[:4]+list(map(val,n['graph'][2]['position']))
            assert words(p[:4])==words([x+0. for x in q[:4]]),(b,i)
            s['matrix_words']+=4;s['discarded_modifiers']+=discard
            s['position_words']+=sum(word(x)==word(y) for x,y in zip(p[4:],q[4:]))
            err=max(abs(x-y) for x,y in zip(p[4:],q[4:]))
            s['max_position_error']=max(s['max_position_error'],err)
            if words(p[4:])!=words(q[4:]):s['position_residuals'].append(dict(id=i,model=words(p[4:]),native=words(q[4:])))
            mounted.append('\t'.join([b,str(i),words(origin),word(w),str(int(c['rtl'])),str(len(stages)),words(v for t in stages for v in t),words(p),str(discard),words(q)]))
            sdf=next(l for l in n['graph'] if l['class']=='SwiftUI.SDFLayer')
            layers={l['path']:l for l in n['graph']}
            assert all(l['sublayerTransform']==n['graph'][0]['sublayerTransform'] for l in n['graph'])
            assert all(val(n['graph'][0]['sublayerTransform'][k])==(1. if k in [0,5,10,15] else 0.) for k in range(16))
            path=sdf['path'];route=[]
            while path!='0':
                route.append(layers[path]);path=path.rsplit('/',1)[0]
            for idx,(initial,expected) in enumerate(zip([[0,0],[1,0],[0,1],[3.25,-7.5]],sdf['toRoot'])):
                p=initial
                for L in route:p=convert(p,L)
                actual=list(map(val,expected))
                s['point_words']+=sum(word(x)==word(y) for x,y in zip(p,actual));s['point_total']+=2
                s['max_point_error']=max(s['max_point_error'],max(abs(x-y) for x,y in zip(p,actual)))
                fields=[words([*map(val,L['bounds']),*map(val,L['anchor']),*map(val,L['position']),*affine(L)]) for L in route]
                coordinates.append('\t'.join([b,str(i),str(idx),words(initial),';'.join(fields),words(p),words(actual)]))
            if k in (3,4):
                other=next(l for l in ns[j*5+(2 if k==3 else 3)]['graph'] if l['class']=='SwiftUI.SDFLayer')
                u=[val(x) for pp in sdf['toRoot'] for x in pp];v=[val(x) for pp in other['toRoot'] for x in pp]
                delta=max(abs(x-y) for x,y in zip(u,v))
                if k==3:
                    s['equivalent_direct_nested_exact_rows']+=words(u)==words(v)
                    s['direct_nested_max_error']=max(s['direct_nested_max_error'],delta)
                    if delta>1e-12:s['direct_nested_residuals'].append(dict(id=i,max_error=delta))
                else:
                    clips=[l for l in route if l['clip']];assert len(clips)==1;s['clip_rows']+=1
                    s['clip_point_words']+=sum(word(x)==word(y) for x,y in zip(u,v));s['max_clip_point_error']=max(s['max_clip_point_error'],delta)
        assert s['max_position_error']<=1e-12 and s['max_point_error']<=1e-12 and s['max_clip_point_error']<=1e-12,(b,s)
        receipt['batches'][b]=dict(s,input_sha256=sha(a),native_sha256=sha(raw))
    rr={n:('\n'.join(rows)+'\n').encode() for n,rows in [('public-replay.tsv',public),('mounted-replay.tsv',mounted),('coordinate-replay.tsv',coordinates)]}
    receipt['sources']={n:sha((ROOT/n).read_bytes()) for n in ['native/transform/PublicAffine.swift','native/transform/MountedAffine.swift','native/transform/cases.py','native/transform/verify_public.py']}
    receipt['replay']={n:sha(v) for n,v in rr.items()}
    return receipt,rr
def main():
    p=argparse.ArgumentParser();p.add_argument('--write',action='store_true');p.add_argument('--live',action='store_true');args=p.parse_args()
    r,rr=compute()
    if args.write:
        (DATA/'public-receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        for n,v in rr.items():(DATA/n).write_bytes(v)
    else:
        assert r==json.loads((DATA/'public-receipt.json').read_text())
        for n,v in rr.items():assert v==(DATA/n).read_bytes()
    if args.live:
        assert subprocess.check_output(['sw_vers','-buildVersion'],text=True).strip()=='25F80'
        assert subprocess.check_output(['uname','-m'],text=True).strip()=='arm64'
        with tempfile.TemporaryDirectory(prefix='lp26-public-affine-') as d0:
            d=pathlib.Path(d0)
            for name,module,batches in [('PublicAffine','PublicAffinePass05',PUBLIC),('MountedAffine','TransformPass05',MOUNTED)]:
                probe=d/name
                subprocess.run(['xcrun','swiftc','-module-name',module,'-module-cache-path',str(d/'swift-cache'),'-Xcc','-fmodules-cache-path='+str(d/'clang-cache'),str(ROOT/f'native/transform/{name}.swift'),'-o',str(probe)],check=True)
                for b,*_ in batches:
                    a=gzip.decompress((DATA/f'{b}-inputs.jsonl.gz').read_bytes());expected=gzip.decompress((DATA/f'{b}-native.jsonl.gz').read_bytes())
                    for _ in range(2):assert subprocess.check_output([str(probe)],input=a,timeout=180)==expected,b
    print(json.dumps(dict(public_contexts=sum(r['batches'][b]['contexts'] for b,*_ in PUBLIC),public_exact_words=sum(r['batches'][b]['exact_words'] for b,*_ in PUBLIC),mounted_contexts=sum(r['batches'][b]['contexts'] for b,*_ in MOUNTED),matrix_words=sum(r['batches'][b]['matrix_words'] for b,*_ in MOUNTED),position_words=sum(r['batches'][b]['position_words'] for b,*_ in MOUNTED),position_residuals=sum(len(r['batches'][b]['position_residuals']) for b,*_ in MOUNTED),scope=r['scope'])))
if __name__=='__main__':main()
