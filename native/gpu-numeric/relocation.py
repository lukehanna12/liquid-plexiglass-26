"""Compare retained compiler/execution identities without equating source paths."""
import json,re,subprocess
from pathlib import Path

def canonical_ir(text,filename):
    # Normalize only the single path referenced by air.source_file_name.
    # Do not strip debug records, instructions, attributes or other metadata.
    match=re.findall(r'^!air\.source_file_name = !\{!(\d+)\}$',text,re.M)
    assert len(match)==1
    key=match[0]
    pattern=r'^!'+key+r' = !\{!"/[^"\n]+/native/gpu-numeric/'+re.escape(filename)+r'"\}$'
    result,n=re.subn(pattern,'!'+key+' = !{!"<checkout>/native/gpu-numeric/'+filename+'"}',text,flags=re.M)
    assert n==1
    return result

def compare_capture(got,want):
    # Historical byte hashes of original AIR remain verified in retained evidence.
    # Fresh relocations must match compiler/flags, linked library and all runs.
    def identity(r):
        return {**r,'profiles':{p:{k:v for k,v in fields.items() if k not in ('air_sha256','ll_sha256')} for p,fields in r['profiles'].items()}}
    assert identity(got)==identity(want),'Target compiler, linked library or measured words changed'

def compare_ir(got,want,filename):
    assert canonical_ir(got.read_text(),filename)==canonical_ir(want.read_text(),filename),'Compiler IR changed beyond source path'

def check_main_ir(root,output,profiles,retained):
    for p,fields in profiles.items():
        ll=output/(p+'.ll')
        subprocess.run(['xcrun','metal','-S','-emit-llvm','-O2',*fields['flags'],'native/gpu-numeric/Probe.metal','-o',str(ll)],cwd=root,check=True)
        compare_ir(ll,retained/(p+'.ll'),'Probe.metal')
