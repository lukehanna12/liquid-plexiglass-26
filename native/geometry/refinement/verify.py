"""Pass 04B: independent numeric replay, immutable parent receipts, and public probes."""
import argparse,gzip,hashlib,importlib.util,json,math,pathlib,struct,subprocess,tempfile
from fractions import Fraction
from model import model,collapse,explicit_elements,compact,f
from cases import cases,triangles,affine_shapes,final_shapes
ROOT=pathlib.Path(__file__).resolve().parents[3]
DATA=ROOT/'evidence/qualification/native-public-geometry-refinement'
OLD=ROOT/'evidence/qualification/native-public-geometry'
MOUNTED=ROOT/'evidence/qualification/native-mounted-shape'
BATCHES=['collapse','threshold','boundary','origin','swap','coeff2','point-boundary','point-limit','point-affine','confirm','triangle-confirm','triangle','affine-confirm','collapse-confirm','collapse-signed','final-confirm']
OLD_BATCHES=['discovery','extra','coeff','limits','affine','heldout','confirmation']
RANDOM_BATCHES=['confirm','affine-confirm','final-confirm']
POINT_BATCHES=['point-boundary','point-limit','point-affine']
def load_module(name,p):
    spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
prior=load_module('prior_geometry',ROOT/'native/geometry/model.py')
mounted=load_module('prior_mounted',ROOT/'native/verify-native-mounted-shape.py')
def sha(b):return hashlib.sha256(b).hexdigest()
def word(x):return struct.pack('>d',x).hex()
def val(w):return struct.unpack('>d',bytes.fromhex(w))[0]
def words(a):return ','.join(map(word,a))
def rows(b):return [json.loads(l) for l in b.splitlines()]
def raw(directory,batch):
    return tuple(gzip.decompress((directory/f'{batch}-{side}.jsonl.gz').read_bytes()) for side in ['inputs','native'])
def actual(n):
    return [(e['kind'],[tuple(map(val,e['words'][i:i+2])) for i in range(0,len(e['words']),2)]) for e in n['elements']]
def flat(p):
    return [word(v) for _,pts in p for q in pts for v in q]
def same(a,b):
    return [(k,len(p)) for k,p in a]==[(k,len(p)) for k,p in b]
def serialize(p):
    return ';'.join(str(k)+':'+words(v for q in pts for v in q) for k,pts in p)
def bound(a,b):
    ds=[sum(abs(Fraction(x)-Fraction(y)) for x,y in zip(u,v)) for (_,p),(_,q) in zip(a,b) for u,v in zip(p,q)]
    x=max(ds,default=Fraction(0));r=float(x)
    return math.nextafter(r,math.inf) if Fraction(r)<x else r
def shape_stats(batch,cs,ns,require_topology):
    s=dict(contexts=len(cs),matching_topology=0,exact_words=0,compared_words=0,prior_exact_on_common_topology=0,refined_exact_on_common_topology=0,common_words=0,exact_rows=0,collapsed_rows=0,max_normalized_control_bound=0,max_control_bound=0)
    replay=[];exceptions=[]
    for c,n in zip(cs,ns):
        assert c['id']==n['id'];a=actual(n);p=model(c);o=prior.model(c)
        # Compare native-storage outputs against old model only on common topology.
        if same(a,p):
            s['matching_topology']+=1;pa,aa=flat(p),flat(a)
            exact=sum(x==y for x,y in zip(pa,aa))
            s['compared_words']+=len(aa);s['exact_words']+=exact;s['exact_rows']+=exact==len(aa)
            b=bound(a,p);scale=max(map(abs,c['rect']));normalized=b/scale if scale else b
            s['max_control_bound']=max(s['max_control_bound'],b)
            s['max_normalized_control_bound']=max(s['max_normalized_control_bound'],normalized)
            if same(a,o):
                s['common_words']+=len(aa);s['prior_exact_on_common_topology']+=sum(x==y for x,y in zip(flat(o),aa));s['refined_exact_on_common_topology']+=exact
        else:
            exceptions.append(dict(id=c['id'],shape=c['shape'],native_kinds=[k for k,_ in a],model_kinds=[k for k,_ in p]))
        z=collapse(c)
        if z is not None:
            # Require native raw point identity, including every repeated coordinate.
            assert same(a,z) and flat(a)==flat(z),(batch,c,n,z)
            s['collapsed_rows']+=1
        replay.append('\t'.join([batch,str(c['id']),c['shape'],words(c['rect']),words(c['radii']),words(c['transform']),serialize(p)]))
    if require_topology:
        assert not exceptions,(batch,exceptions[:5])
        assert s['max_normalized_control_bound']<4e-7,(batch,s)
        assert s['refined_exact_on_common_topology']>=s['prior_exact_on_common_topology'],(batch,s)
    s['topology_exceptions']=exceptions
    return s,replay

def triangle_points(rect):
    x,y,w,h=rect
    return [compact(p) for p in [[x+w/2,y],[x+w,y+h],[x,y+h]]]
def triangle_bounds(rect):
    p=triangle_points(rect);lo=[min(a[i] for a in p) for i in range(2)];hi=[max(a[i] for a in p) for i in range(2)]
    return [*lo,hi[0]-lo[0],hi[1]-lo[1]]
def report():
    result={};shape_replay=[];point_replay=[];triangle_replay=[]
    for batch in OLD_BATCHES:
        a,b=raw(OLD,batch);s,replay=shape_stats('parent-'+batch,rows(a),rows(b),True)
        s.update(input_sha256=sha(a),native_sha256=sha(b));result['parent-'+batch]=s;shape_replay+=replay
    point_total=0
    for batch in BATCHES:
        a,b=raw(DATA,batch);cs,ns=rows(a),rows(b)
        assert len(cs)==len(ns)
        s=dict(contexts=len(cs),input_sha256=sha(a),native_sha256=sha(b))
        if batch=='confirm':assert cs==list(cases())
        if batch=='triangle-confirm':assert cs==list(triangles())
        if batch=='affine-confirm':assert cs==list(affine_shapes())
        if batch=='final-confirm':assert cs==list(final_shapes())
        if batch in POINT_BATCHES:
            count=0
            for c,n in zip(cs,ns):
                assert c['id']==n['id'];p=explicit_elements(c);a0=actual(n)
                assert same(p,a0) and flat(p)==flat(a0),(batch,c)
                count+=len(flat(p))
                point_replay.append('\t'.join([batch,str(c['id']),words(c['transform']),words(v for p in c['controls'] for v in p),serialize(p)]))
            s['exact_control_words']=count;point_total+=count
        elif batch=='triangle-confirm':
            for c,n in zip(cs,ns):
                assert c['id']==n['id'];p=triangle_points(c['rect'])
                assert flat([(0,[p[0]]),(1,[p[1]]),(1,[p[2]]),(4,[])])==flat(actual(n)),c
                assert words(triangle_bounds(c['rect']))==','.join(n['bounds']),c
                triangle_replay.append('\t'.join([str(c['id']),words(c['rect']),words(triangle_bounds(c['rect']))]))
            s['exact_vertex_words']=len(cs)*6;s['exact_bounds_words']=len(cs)*4
        elif batch=='triangle':
            # Four discriminating public rectangle routes per mounted triangle.
            # The correct join uses the already-narrowed resolved rectangle.
            exact=0
            for c,n in zip(cs,ns):
                assert c['id']==n['id']
                if c['id']%4==1:
                    p=triangle_points(c['rect']);assert flat([(0,[p[0]]),(1,[p[1]]),(1,[p[2]]),(4,[])])==flat(actual(n))
                    assert words(triangle_bounds(c['rect']))==','.join(n['bounds'])
                    assert list(map(f,triangle_bounds(c['rect'])))==c['nativeMounted']
                    exact+=1
            assert exact==40;s['exact_mounted_joins']=exact
        else:
            t,replay=shape_stats(batch,cs,ns,batch in RANDOM_BATCHES)
            s.update(t)
            if batch in RANDOM_BATCHES or batch=='collapse-confirm':shape_replay+=replay
        result[batch]=s
    # Reproduce all 256 existing mounted projections with the new triangle
    # public vertex conversion only; old independent verifier stays intact.
    counts=dict(triangle=0,uneven=0,other=0,previous_triangle_residuals=0)
    for line in (MOUNTED/'projection.tsv').read_text().splitlines():
        shape,size,t,scale,expected=line.split();size,t,e=[list(map(val,v.split(','))) for v in [size,t,expected]];scale=val(scale)
        if shape=='triangle':
            r=mounted.transformed_bounds(6,size,t,scale)
            counts['previous_triangle_residuals']+=r!=e
            assert words(list(map(f,triangle_bounds(r))))==words(e),line
            counts['triangle']+=1
        elif shape=='uneven':
            assert words(mounted.transformed_bounds(5,size,t,scale))==words(e);counts['uneven']+=1
        else:
            assert max(abs(x-y) for x,y in zip(mounted.transformed_bounds(2 if shape=='circle' else 0,size,t,scale),e))<=1e-10;counts['other']+=1
    assert counts==dict(triangle=40,uneven=40,other=176,previous_triangle_residuals=7),counts
    assert point_total==24136,point_total
    rr={name:('\n'.join(v)+'\n').encode() for name,v in [('shape-replay.tsv',shape_replay),('point-replay.tsv',point_replay),('triangle-replay.tsv',triangle_replay)]}
    sources=['native/geometry/refinement/Paths.swift','native/geometry/refinement/model.py','native/geometry/refinement/cases.py','native/geometry/model.py','native/verify-native-mounted-shape.py']
    record=dict(target='25F80 / Apple M2',scope='Finite public Path command storage, ordered affine FMA, compact built-in shape refinement and mounted triangle projection. No private SDF or raster proof.',batches=result,mounted_projection=counts,sources={p:sha((ROOT/p).read_bytes()) for p in sources},replay={p:sha(v) for p,v in rr.items()})
    return json.loads(json.dumps(record)),rr
def main():
    p=argparse.ArgumentParser();p.add_argument('--write',action='store_true');p.add_argument('--live',action='store_true');args=p.parse_args()
    r,rr=report()
    if args.write:
        (DATA/'receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        for k,v in rr.items():(DATA/k).write_bytes(v)
    else:
        assert r==json.loads((DATA/'receipt.json').read_text())
        for k,v in rr.items():assert v==(DATA/k).read_bytes()
    if args.live:
        assert subprocess.check_output(['sw_vers','-buildVersion'],text=True).strip()=='25F80'
        assert subprocess.check_output(['uname','-m'],text=True).strip()=='arm64'
        with tempfile.TemporaryDirectory(prefix='public-path-refinement-') as d:
            d=pathlib.Path(d);exe=d/'probe'
            subprocess.run(['xcrun','swiftc','-module-cache-path',str(d/'swift-cache'),'-Xcc','-fmodules-cache-path='+str(d/'clang-cache'),str(ROOT/'native/geometry/refinement/Paths.swift'),'-o',str(exe)],check=True)
            for batch in BATCHES:
                a,b=raw(DATA,batch)
                for _ in range(2):assert subprocess.check_output([str(exe)],input=a)==b,batch
    print(json.dumps(dict(contexts=sum(v['contexts'] for v in r['batches'].values()),new_contexts=sum(r['batches'][b]['contexts'] for b in BATCHES),mounted=r['mounted_projection'],point_words=sum(r['batches'][b]['exact_control_words'] for b in POINT_BATCHES),old_exact=sum(r['batches']['parent-'+b]['prior_exact_on_common_topology'] for b in OLD_BATCHES),new_exact_common=sum(r['batches']['parent-'+b]['refined_exact_on_common_topology'] for b in OLD_BATCHES),new_exact_all=sum(r['batches']['parent-'+b]['exact_words'] for b in OLD_BATCHES),new_words_all=sum(r['batches']['parent-'+b]['compared_words'] for b in OLD_BATCHES),old_words_common=sum(r['batches']['parent-'+b]['common_words'] for b in OLD_BATCHES),collapsed=sum(v.get('collapsed_rows',0) for v in r['batches'].values()),scope=r['scope'])))
if __name__=='__main__':main()
