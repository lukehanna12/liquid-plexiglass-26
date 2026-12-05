"""Replay bounded public shape observations; exact bytes and explicit residuals."""
import argparse,gzip,hashlib,json,math,os,pathlib,struct,subprocess,tempfile
from model import model
from cases import cases
from vector_cases import cases as vector_cases
from fractions import Fraction
ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=ROOT/'evidence/qualification/native-public-geometry'
BATCHES=['discovery','extra','coeff','limits','affine','heldout','confirmation']
def sha(b):return hashlib.sha256(b).hexdigest()
def word(v):return struct.pack('>d',v).hex()
def val(w):return struct.unpack('>d',bytes.fromhex(w))[0]
def rows(b):return [json.loads(l) for l in b.splitlines()]
def analyze(c,n):
    assert c['id']==n['id']
    predicted=model(c)
    actual=[(e['kind'],list(zip(*[iter(map(val,e['words']))]*2))) for e in n['elements']]
    same=[(k,len(p)) for k,p in predicted]==[(k,len(p)) for k,p in actual]
    if not same:
        return predicted,False,0,0,None,None
    errors=[];exact=0;total=0
    for (_,pp),(_,aa) in zip(predicted,actual):
        for p,a in zip(pp,aa):
            # The exact L1 difference bounds the Euclidean displacement of
            # corresponding controls. Round the bound outward if necessary.
            delta=sum(abs(Fraction(x)-Fraction(y)) for x,y in zip(p,a))
            b=float(delta)
            errors.append(math.nextafter(b,math.inf) if Fraction(b)<delta else b)
            for x,y in zip(p,a):
                exact+=word(x)==word(y);total+=1
    error=max(errors,default=0)
    scale=max(map(abs,c['rect']))
    return predicted,True,exact,total,error,error/scale if scale else error
def report():
    stats={};tsv=[];exceptions=[]
    for batch in BATCHES:
        inputs=gzip.decompress((DATA/f'{batch}-inputs.jsonl.gz').read_bytes())
        output=gzip.decompress((DATA/f'{batch}-native.jsonl.gz').read_bytes())
        cs=rows(inputs);ns=rows(output)
        assert len(cs)==len(ns)
        if batch in ('heldout','confirmation'):assert cs==list(cases(batch))
        s=dict(contexts=len(cs),matching_topology=0,exact_words=0,compared_words=0,exact_control_rows=0,max_control_distance=0,max_normalized_control_distance=0,input_sha256=sha(inputs),native_sha256=sha(output))
        for c,n in zip(cs,ns):
            p,same,exact,total,error,normalized=analyze(c,n)
            if same:
                s['matching_topology']+=1;s['exact_words']+=exact;s['compared_words']+=total;s['exact_control_rows']+=int(exact==total)
                s['max_control_distance']=max(s['max_control_distance'],error)
                s['max_normalized_control_distance']=max(s['max_normalized_control_distance'],normalized)
                assert normalized<4e-7,(batch,c,error,normalized)
            else:exceptions.append(dict(batch=batch,id=c['id'],case=c,native=n,predicted=p))
            tsv.append('\t'.join([batch,str(c['id']),c['shape'],','.join(map(word,c['rect'])),','.join(map(word,c['radii'])),','.join(map(word,c['transform'])),';'.join(str(k)+':'+','.join(word(x) for a in pts for x in a) for k,pts in p)]))
        stats[batch]=s
    assert [(x['batch'],x['id']) for x in exceptions]==[('confirmation',1155)]
    ex=exceptions[0]['native'];assert ex['bounds'][2:]==['0000000000000000']*2
    return dict(target='macOS 26.5.1 / 25F80 / Apple M2',scope='owned public Path controls, not private glass SDF; finite observations; two independently launched identical captures per batch; exact L1 control difference rounded outward bounds corresponding curve displacement',sources={p:sha((ROOT/p).read_bytes()) for p in ['native/geometry/PublicPaths.swift','native/geometry/model.py','native/geometry/cases.py']},batches=stats,exceptions=exceptions),('\n'.join(tsv)+'\n').encode()
def verify_vectors():
    r=json.loads((DATA/'vector-receipt.json').read_text())
    assert r['contexts']==192 and r['query_points']==1728 and r['fill_decisions']==3456 and r['repeats']==2
    for path,digest in r['sources'].items():assert sha((ROOT/path).read_bytes())==digest
    for path,digest in r['files'].items():assert sha((DATA/path).read_bytes())==digest
    cs=rows((DATA/'vector-input.jsonl').read_bytes());ns=rows((DATA/'vector-native.jsonl').read_bytes())
    assert cs==list(vector_cases()) and len(cs)==len(ns)==192
    lines=[]
    for c,n in zip(cs,ns):
        assert c['id']==n['id'] and len(c['points'])==len(n['nonzero'])==len(n['evenodd'])==9
        controls='|'.join(';'.join(','.join(word(v) for p in s for v in p) for s in co) for co in c['contours'])
        points=';'.join(','.join(map(word,p)) for p in c['points'])
        lines.append('\t'.join([str(c['id']),word(c['scale']),controls,points,*[''.join('1' if x else '0' for x in n[k]) for k in ['nonzero','evenodd']]]))
    assert ('\n'.join(lines)+'\n').encode()==(DATA/'vector-replay.tsv').read_bytes()
    return r
def main():
    p=argparse.ArgumentParser();p.add_argument('--write',action='store_true');p.add_argument('--live',action='store_true');args=p.parse_args()
    record,replay=report()
    verify_vectors()
    record['replay_sha256']=sha(replay)
    # JSON roundtrip canonicalizes tuple-based model elements.
    record=json.loads(json.dumps(record))
    if args.write:
        (DATA/'receipt.json').write_text(json.dumps(record,indent=2)+'\n');(DATA/'replay.tsv').write_bytes(replay)
    else:
        assert json.loads((DATA/'receipt.json').read_text())==record
        assert (DATA/'replay.tsv').read_bytes()==replay
    if args.live:
        assert subprocess.check_output(['sw_vers','-buildVersion'],text=True).strip()=='25F80'
        assert subprocess.check_output(['uname','-m'],text=True).strip()=='arm64'
        with tempfile.TemporaryDirectory(prefix='public-path-') as d:
            d=pathlib.Path(d);exe=d/'probe'
            subprocess.run(['xcrun','swiftc','-module-cache-path',str(d/'swift-cache'),'-Xcc','-fmodules-cache-path='+str(d/'clang-cache'),str(ROOT/'native/geometry/PublicPaths.swift'),'-o',str(exe)],check=True)
            for batch in BATCHES:
                inputs=gzip.decompress((DATA/f'{batch}-inputs.jsonl.gz').read_bytes())
                expected=gzip.decompress((DATA/f'{batch}-native.jsonl.gz').read_bytes())
                for _ in range(2):assert subprocess.check_output([str(exe)],input=inputs)==expected,batch
            exe=d/'vector-probe'
            subprocess.run(['xcrun','swiftc','-module-cache-path',str(d/'swift-cache'),'-Xcc','-fmodules-cache-path='+str(d/'clang-cache'),str(ROOT/'native/geometry/VectorContainment.swift'),'-o',str(exe)],check=True)
            for _ in range(2):assert subprocess.check_output([str(exe)],input=(DATA/'vector-input.jsonl').read_bytes())==(DATA/'vector-native.jsonl').read_bytes()
    print(json.dumps({k:v for k,v in record.items() if k not in ('exceptions','sources')},indent=2))
if __name__=='__main__':main()
