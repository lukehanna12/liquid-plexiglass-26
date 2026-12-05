"""Self-contained repeat capture for owned public mesh fixtures."""
import argparse,json,pathlib,subprocess,tempfile
from cases import cases
ROOT=pathlib.Path(__file__).resolve().parents[2]
def capture(dest,ids=None):
    assert subprocess.check_output(['sw_vers','-buildVersion'],text=True).strip()=='25F80'
    assert subprocess.check_output(['sysctl','-n','machdep.cpu.brand_string'],text=True).strip()=='Apple M2'
    with tempfile.TemporaryDirectory(prefix='lp26-mesh-') as tmp:
        d=pathlib.Path(tmp);exe=d/'probe'
        subprocess.run(['xcrun','swiftc','-g','-module-name','LP26MeshProbe','-module-cache-path',str(d/'swift'),'-Xcc','-fmodules-cache-path='+str(d/'clang'),str(ROOT/'native/mesh/PublicMesh.swift'),'-o',str(exe),'-framework','AppKit','-framework','SwiftUI','-framework','QuartzCore','-framework','Metal'],check=True)
        with dest.open('w') as out:
            for i,(group,inp) in enumerate(cases()):
                if ids is not None and i not in ids:continue
                for repeat in range(2):
                    run=subprocess.check_output(['xcrun','lldb','-b','-o','breakpoint set -n ready','-o','run','-o',f'script exec(open("{ROOT}/native/mesh/trace.py").read())','--',str(exe),*map(str,inp)],cwd=d,text=True,stderr=subprocess.STDOUT,timeout=180)
                    lines=[json.loads(l[10:]) for l in run.splitlines() if l.startswith('MESHTRACE ')]
                    models=[json.loads(l[6:]) for l in run.splitlines() if l.startswith('MODEL ')]
                    if len(lines)!=1 or len(models)!=1:
                        print(run[-5000:]);raise RuntimeError((i,repeat))
                    out.write(json.dumps(dict(id=i,group=group,input=inp,repeat=repeat,model=models[0],trace=lines[0]),sort_keys=True)+'\n');out.flush()
                print('completed case',i,flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('output',type=pathlib.Path);p.add_argument('--ids',nargs='+',type=int);a=p.parse_args();capture(a.output,a.ids)
