"""Run the two extra owned kernels under explicit compiler profiles."""
import hashlib,json,pathlib,subprocess,sys
from extra_cases import inputs
SRC=pathlib.Path(__file__).resolve().parent
def sha(b):return hashlib.sha256(b).hexdigest()
def capture(d):
    d.mkdir(parents=True,exist_ok=True);cache=d/'cache';cache.mkdir(exist_ok=True)
    assert subprocess.check_output(['sw_vers','-buildVersion'],text=True).strip()=='25F80'
    assert subprocess.check_output(['sysctl','-n','machdep.cpu.brand_string'],text=True).strip()=='Apple M2'
    exe=d/'probe'
    subprocess.run(['xcrun','clang','-fobjc-arc','-fmodules-cache-path='+str(cache),str(SRC/'Extra.m'),'-framework','Foundation','-framework','Metal','-o',str(exe)],check=True)
    out={'build':'25F80','device':'Apple M2','compiler':subprocess.check_output(['xcrun','metal','--version'],text=True).splitlines()[0],'profiles':{},'runs':[]}
    for n,data in inputs().items():(d/(n+'.in')).write_bytes(data)
    for p,flags in [('precise',['-fno-fast-math','-ffp-contract=off']),('fast',['-ffast-math'])]:
        air=d/(p+'.air');lib=d/(p+'.metallib');ll=d/(p+'.ll')
        subprocess.run(['xcrun','metal','-c','-O2',*flags,'Extra.metal','-o',str(air)],cwd=SRC,check=True)
        subprocess.run(['xcrun','metallib',str(air),'-o',str(lib)],check=True)
        subprocess.run(['xcrun','metal','-S','-emit-llvm','-O2',*flags,'Extra.metal','-o',str(ll)],cwd=SRC,check=True)
        out['profiles'][p]={'flags':flags,'air_sha256':sha(air.read_bytes()),'metallib_sha256':sha(lib.read_bytes()),'ll_sha256':sha(ll.read_bytes())}
        for fn in inputs():
            for i in range(2):
                dest=d/f'{p}-{fn}-{i}.bin'
                r=json.loads(subprocess.check_output([str(exe),str(lib),fn,str(d/(fn+'.in')),str(dest),p],text=True,timeout=90))
                r.update(repeat=i,sha256=sha(dest.read_bytes()));out['runs'].append(r)
            assert (d/f'{p}-{fn}-0.bin').read_bytes()==(d/f'{p}-{fn}-1.bin').read_bytes()
    (d/'capture.json').write_text(json.dumps(out,indent=2)+'\n');print(json.dumps(out))
if __name__=='__main__':capture(pathlib.Path(sys.argv[1]).resolve())
