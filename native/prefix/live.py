"""Repeat five retained public controls; the full diagnostic set is separately retained."""
import json, pathlib, subprocess, tempfile, sys
from verify import ROOT, DIR
def main():
    assert subprocess.check_output(['sw_vers','-buildVersion'],text=True).strip()=='25F80'
    assert subprocess.check_output(['sysctl','-n','machdep.cpu.brand_string'],text=True).strip()=='Apple M2'
    rows=[json.loads(l) for l in (DIR/'public.jsonl').read_text().splitlines()]
    with tempfile.TemporaryDirectory(prefix='lp26-prefix-live-') as tmp:
        p=pathlib.Path(tmp);exe=p/'probe'
        subprocess.run(['xcrun','swiftc','-g','-module-name','LP26PrefixProbe','-module-cache-path',str(p/'swift'),'-Xcc','-fmodules-cache-path='+str(p/'clang'),str(ROOT/'native/radius/PublicMaterializer.swift'),'-o',str(exe),'-framework','AppKit','-framework','SwiftUI','-framework','QuartzCore','-framework','Metal'],check=True)
        for r in rows:
            if '--full' not in sys.argv and r['id'] not in (0,4,7,10,14):continue
            out=subprocess.check_output(['xcrun','lldb','-b','-o','breakpoint set -n ready','-o','run','-o',f'script exec(open("{ROOT}/native/prefix/trace.py").read())','--',str(exe),*map(str,r['input'])],cwd=p,text=True,stderr=subprocess.STDOUT,timeout=70)
            trace=[json.loads(l[12:]) for l in out.splitlines() if l.startswith('PREFIXTRACE ')]
            model=[json.loads(l[6:]) for l in out.splitlines() if l.startswith('MODEL ')]
            assert trace==[r['trace']] and model==[r['model']],r['id']
    print('Exact live prefix public recapture passed')
if __name__=='__main__':main()
