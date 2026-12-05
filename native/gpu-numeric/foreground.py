"""Replay pinned Oracle foreground native-only witness using owned resources."""
import hashlib, importlib.util, json, lzma, pathlib, subprocess, tempfile, sys
ROOT=pathlib.Path(__file__).resolve().parents[2]
DATA=ROOT/'evidence/qualification/native-gpu-numeric-v1'
O=DATA/'oracle'
W=json.loads((O/'foreground_sdf_direct_nonvacuous.json').read_text())
def sha(x): return hashlib.sha256(x).hexdigest()
def native_text():
    a=W['executed_pipeline_archive']
    obj=lzma.decompress((O/pathlib.Path(a['retained_object']).name).read_bytes())
    text=obj[a['text_offset_in_object']:a['text_offset_in_object']+a['text_bytes']]
    assert sha(text)==a['retained_native_text_sha256']
    return text
def inputs():
    spec=importlib.util.spec_from_file_location('fg_inputs',O/'foreground_sdf_direct_inputs.py')
    mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
    return mod.inputs
def verify_dirs(dirs,write=False):
    gen=inputs(); txt=native_text(); rows=[]; archives=[]
    for d in dirs:
        raw=(d/'pipeline_archive.bin').read_bytes()
        assert raw.count(txt)==1
        archives.append({'sha256':sha(raw),'bytes':len(raw),'native_text_offset':raw.index(txt),'native_text_occurrences':1})
        for r in W['runs']:
            m,s=r['mode'],r['seed'];prefix=f'm{m}_s{s}'
            for name,key,expected in zip(('tex','uniform','half'),('texture_sha256','uniform_sha256','edr_scale_sha256'),gen(m,s)):
                raw_in=(d/(prefix+'.'+name+'.bin')).read_bytes()
                assert raw_in==expected and sha(raw_in)==r[key],(prefix,name)
            raw_out=(d/(prefix+'.out.bin')).read_bytes()
            assert len(raw_out)==8192 and sha(raw_out)==r['output_sha256'],prefix
            if write and r.get('retained_output'):
                (DATA/'foreground'/(prefix+'.out.bin.xz')).write_bytes(lzma.compress(raw_out))
            rows.append({'mode':m,'seed':s,'output_sha256':sha(raw_out)})
    assert len({x['output_sha256'] for x in rows})==9
    return {'target':W['target'],'archives':archives,'runs':rows,'distinct_output_count':9,'air_native_pair_compared':False,'scope':'Exact nonvacuous native-only output recapture and archive text containment; not decoded dispatched-region identity or independent AIR evaluation.'}
def verify_retained():
    r=json.loads((DATA/'foreground/receipt.json').read_text())
    assert r['target']==W['target'] and len(r['archives'])==2 and len(r['runs'])==36
    for a in r['archives']:assert a['native_text_occurrences']==1
    text=native_text();raw=lzma.decompress((DATA/'foreground/pipeline_archive.bin.xz').read_bytes())
    assert raw.count(text)==1 and sha(raw)==r['archives'][0]['sha256'] and raw.index(text)==r['archives'][0]['native_text_offset']
    for row in W['runs']:
        assert sum(x=={k:row[k] for k in ('mode','seed','output_sha256')} for x in r['runs'])==2
        if row.get('retained_output'):
            p=DATA/'foreground'/pathlib.Path(row['retained_output']).name
            assert sha(lzma.decompress(p.read_bytes()))==row['output_sha256']
    assert len({x['output_sha256'] for x in r['runs']})==9 and not r['air_native_pair_compared']
    print('Foreground native-only retained: 36 completed runs / 9 distinct outputs / exact archive text containment')
def live():
    assert subprocess.check_output(['sw_vers','-buildVersion'],text=True).strip()=='25F80'
    assert subprocess.check_output(['sysctl','-n','machdep.cpu.brand_string'],text=True).strip()=='Apple M2'
    with tempfile.TemporaryDirectory(prefix='lp26-fg-') as tmp:
        d=pathlib.Path(tmp);exe=d/'fg';cache=d/'cache';cache.mkdir()
        subprocess.run(['xcrun','swiftc','-module-cache-path',str(cache),str(O/'foreground_sdf_direct_probe.swift'),'-o',str(exe)],check=True)
        dirs=[d/'a',d/'b']
        for path in dirs:
            path.mkdir();out=subprocess.check_output([str(exe),str(path)],text=True,timeout=90)
            assert sum(line.startswith('done ') for line in out.splitlines())==18
        print(json.dumps(verify_dirs(dirs)))
if __name__=='__main__':
    if sys.argv[1:]==['--live']:live()
    elif sys.argv[1:2]==['--capture']:
        dirs=[pathlib.Path(x) for x in sys.argv[2:]]
        r=verify_dirs(dirs,True)
        (DATA/'foreground/pipeline_archive.bin.xz').write_bytes(lzma.compress((dirs[0]/'pipeline_archive.bin').read_bytes()))
        (DATA/'foreground/receipt.json').write_text(json.dumps(r,indent=2)+'\n')
        verify_retained()
    else:verify_retained()
