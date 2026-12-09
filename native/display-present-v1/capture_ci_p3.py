"""Fresh repeated public P3 counterexample experiment."""
import argparse,pathlib,subprocess,tempfile,json,gzip,struct,collections
def f(w):return struct.unpack('<f',struct.pack('<I',w))[0]
def h(v):return struct.unpack('<H',struct.pack('<e',v))[0]
def run(repo,output):
 output.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='lp26-pass33-p3-') as t:
    t=pathlib.Path(t)
    E=repo/'evidence/qualification/native-display-edr-v1'
    read=lambda n:[json.loads(l) for l in gzip.decompress((E/(n+'.jsonl.gz')).read_bytes()).splitlines()]
    exe=t/'probe';r=subprocess.run(['clang','-O2','-fobjc-arc','-framework','Foundation','-framework','Metal','-framework','CoreImage','-framework','CoreGraphics',str(pathlib.Path(__file__).with_name('CoreImageP3.m')),'-o',str(exe)],capture_output=True,text=True)
    assert r.returncode==0,r.stderr
    runs=[subprocess.run([str(exe)],capture_output=True,text=True,check=True).stdout for _ in range(2)]
    assert runs[0]==runs[1]
    rows=[json.loads(l) for l in runs[0].splitlines()];assert len(rows)==256
    m={}
    for seed in range(2):
      for rep in 'ab':
        for r in read(f'mounted-{seed}-{rep}'):
          if r['dest']==1 and r['tag'] and r['tone']:
            for i,p in enumerate(r['frames'][1]):
              k=(seed,i,r['tag'])
              assert k not in m or m[k]==p
              m[k]=p
    counts=collections.defaultdict(collections.Counter)
    for r in rows:
        p=m[r['seed'],r['index'],r['tag']];k=str((r['working'],r['workingHalf'],r['mode']))
        counts[k]['floatToHalfResiduals']+=sum(x!=y for x,y in zip(p,map(lambda w:h(f(w)),r['f32'])))
        counts[k]['halfResiduals']+=sum(x!=y for x,y in zip(p,r['f16']))
        counts[k]['words']+=4
    result=dict(cases=len(rows),repeatedExactly=True,variants=dict(counts),rows=rows)
    out=output/'ci-p3.json.gz'
    out.write_bytes(gzip.compress((json.dumps(result,sort_keys=True,indent=2)+'\n').encode(),mtime=0))
    print(json.dumps({k:v for k,v in result.items() if k!='rows'}))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("output",type=pathlib.Path);args=a.parse_args()
    run(pathlib.Path(__file__).resolve().parents[2],args.output)
