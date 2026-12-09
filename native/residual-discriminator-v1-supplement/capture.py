"""Re-execute the owned native controls in a new external directory.
No private capture or automatic producer claims. Keep fresh outputs separate.
"""
import argparse,copy,gzip,json,os,subprocess,sys
from pathlib import Path
import importlib.util
_spec=importlib.util.spec_from_file_location('pass34b_replay',Path(__file__).with_name('verify.py'))
V=importlib.util.module_from_spec(_spec);_spec.loader.exec_module(V)
D,F=V.D,V.F
ROOT=V.ROOT;HERE=Path(__file__).resolve().parent;E=V.E
def run(a):
    subprocess.run(list(map(str,a)),check=True)
def fresh(out,mode):
    assert subprocess.check_output(['/usr/sbin/sysctl','-n','kern.osversion'],text=True).strip()=='25F80'
    out=out.resolve()
    assert not out.exists() and ROOT not in out.parents and out!=ROOT
    out.mkdir(parents=True)
    C=ROOT/'native/spatial-frame-v1'
    if mode in ('density','constant'):
        run(['clang','-O2','-fobjc-arc','-c',C/'Capture.m','-o',out/'capture.o'])
        run(['swiftc','-O','-module-cache-path',out/'swift-cache','-import-objc-header',C/'Capture.h',HERE/'Density.swift',out/'capture.o','-framework','Metal','-o',out/'probe'])
        cs,ms,src=D.cases();inp=out/'input';inp.mkdir()
        if mode=='density':
            for c in cs:
                n=c['sources'][0];d=inp/n;d.mkdir()
                for l,p in enumerate(F.predict(ms[n],src[ms[n]['source']])):(d/f'level-{l}.bin').write_bytes(F.raw(p))
        else:
            original=next(c for c in cs if c['name']=='discovery-feedback-3-density4')
            cs=[]
            for split,alphas in [('discovery',[.25,.5,.75,1]),('heldout',[.1875,.375,.625,.875])]:
                for j,a in enumerate(alphas):
                    for offset in (0,1/1024,-1/1024):
                        c=copy.deepcopy(original);name=f'{split}-{j}-{len(cs)}';c['name']=name;c['stages']=c['stages'][:1];c['sources']=[name];c['initial']=[0]*(c['width']*c['height']*4)
                        for k in range(4):c['stages'][0]['vertices'][k*8+4]+=offset
                        d=inp/name;d.mkdir();color=list(map(F.word,[a*.25,a*.5,a*.75,a]))
                        for l in range(3):(d/f'level-{l}.bin').write_bytes(F.raw(color*((32>>l)**2)))
                        cs.append(c)
        (out/'cases.json').write_text(json.dumps(cs))
        for rep in 'ab':
            (out/rep).mkdir()
            run([out/'probe',out/'cases.json',inp,out/rep])
    elif mode=='p3':
        run(['clang','-O2','-fobjc-arc','-framework','AppKit','-framework','Foundation','-framework','Metal','-framework','QuartzCore','-framework','CoreGraphics',HERE/'P3.m','-o',out/'probe'])
        rows=[]
        for seed in range(4):
            reps=[]
            for rep in 'ab':
                raw=subprocess.check_output([str(out/'probe'),str(seed)])
                (out/f'{seed}-{rep}.jsonl').write_bytes(raw)
                reps.append([json.loads(l) for l in raw.splitlines()])
            assert reps[0]==reps[1],seed
            rows+=reps[0]
        assert rows==V.gz(E/'p3-controls.json.gz')
        print('P3: repeat and retained corpus exact',len(rows))
        return
    else:
        d=V.gz(E/'tap-report.json.gz');inp=out/'input';inp.mkdir()
        for c,r in zip(d['cases'],d['observations'],strict=True):
            for name,b in zip(c['levels'],r['sourceWords'],strict=True):(inp/name).write_bytes(bytes.fromhex(b))
        (out/'cases.json').write_text(json.dumps(d['cases']))
        run(['swiftc','-O','-module-cache-path',out/'swift-cache',ROOT/'native/compositor-lineage-v1/Sample.swift','-framework','Metal','-o',out/'probe'])
        for rep in 'ab':
            (out/rep).mkdir();run([out/'probe',out/'cases.json',inp,out/rep])
    receipt=V.load(E/'repeat-receipt.json');expected={r['path']:r for r in receipt['files'] if r['experiment']==mode}
    a,b=out/'a',out/'b'
    assert {str(p.relative_to(a)) for p in a.rglob('*.bin')}==set(expected)
    assert {str(p.relative_to(b)) for p in b.rglob('*.bin')}==set(expected)
    for p,r in expected.items():
        x=(a/p).read_bytes();assert x==(b/p).read_bytes() and len(x)==r['bytes'] and V.sha(x)==r['sha256'],p
    print(mode,'repeat and retained corpus exact',len(expected),'files')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('mode',choices=('density','constant','p3','tap'));p.add_argument('output',type=Path);a=p.parse_args();fresh(a.output,a.mode)
