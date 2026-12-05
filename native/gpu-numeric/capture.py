"""Owned public Metal API only; compile exact source into two explicit profiles."""
import argparse, hashlib, json, os, pathlib, subprocess, sys
from cases import inputs
ROOT=pathlib.Path(__file__).resolve().parents[2]
SRC=ROOT/'native/gpu-numeric'
def run(d):
    d.mkdir(parents=True,exist_ok=True); cache=d/'cache';cache.mkdir(exist_ok=True)
    assert subprocess.check_output(['sw_vers','-buildVersion'],text=True).strip()=='25F80'
    assert subprocess.check_output(['sysctl','-n','machdep.cpu.brand_string'],text=True).strip()=='Apple M2'
    exe=d/'probe'
    subprocess.run(['xcrun','clang','-fobjc-arc','-fmodules-cache-path='+str(cache),str(SRC/'Probe.m'),'-framework','Foundation','-framework','Metal','-o',str(exe)],check=True)
    info={'build':'25F80','device':'Apple M2','compiler':subprocess.check_output(['xcrun','metal','--version'],text=True).splitlines()[0],'xcode':subprocess.check_output(['xcodebuild','-version'],text=True).strip(),'profiles':{},'runs':[]}
    all_inputs=inputs()
    for name,raw in all_inputs.items():(d/(name+'.in')).write_bytes(raw)
    for profile,flags in [('precise',['-fno-fast-math','-ffp-contract=off']),('fast',['-ffast-math'])]:
        air=d/(profile+'.air');lib=d/(profile+'.metallib')
        subprocess.run(['xcrun','metal','-c','-O2',*flags,str(SRC/'Probe.metal'),'-o',str(air)],check=True)
        subprocess.run(['xcrun','metallib',str(air),'-o',str(lib)],check=True)
        info['profiles'][profile]={'flags':flags,'air_sha256':hashlib.sha256(air.read_bytes()).hexdigest(),'metallib_sha256':hashlib.sha256(lib.read_bytes()).hexdigest()}
        for name in all_inputs:
            for r in range(2):
                out=d/f'{profile}-{name}-{r}.bin'
                line=subprocess.check_output([str(exe),str(lib),'narrow' if name=='narrow' else 'primitives',str(d/(name+'.in')),str(out),profile],text=True,timeout=90)
                record=json.loads(line);record['batch']=name;record['repeat']=r;record['sha256']=hashlib.sha256(out.read_bytes()).hexdigest();info['runs'].append(record)
            assert (d/f'{profile}-{name}-0.bin').read_bytes()==(d/f'{profile}-{name}-1.bin').read_bytes(),(profile,name)
    (d/'capture.json').write_text(json.dumps(info,indent=2)+'\n')
    print(json.dumps(info))
if __name__=='__main__':run(pathlib.Path(sys.argv[1]).resolve())
