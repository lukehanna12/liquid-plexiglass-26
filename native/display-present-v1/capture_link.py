"""Fresh public display-link capture. Output must be a separate scratch directory."""
import argparse,pathlib,subprocess,tempfile,json,gzip,collections
import capture
def run(repo,output):
 with tempfile.TemporaryDirectory(prefix='lp26-pass33-displaylink-') as d:
    d=pathlib.Path(d)
    inp=d/'input';inp.mkdir();s8,xr=capture.tables(repo)
    for seed in range(2):
        for phase in range(2):(inp/f'source-{seed}-{phase}.bin').write_bytes(capture.sources(repo,seed,phase))
    exe=d/'probe';cc=subprocess.run(['clang','-O2','-fobjc-arc','-framework','AppKit','-framework','Foundation','-framework','Metal','-framework','QuartzCore',str(pathlib.Path(__file__).with_name('DisplayLink.m')),'-o',str(exe)],capture_output=True,text=True)
    assert cc.returncode==0,cc.stderr
    rows=[];raws={};counts=collections.Counter();errors=[]
    for seed in range(2):
        for rep in range(2):
            out=d/f'{seed}-{rep}';out.mkdir()
            r=subprocess.run([str(exe),str(inp),str(out),str(seed)],capture_output=True,text=True)
            assert r.returncode==0,r.stderr[-3000:]+r.stdout[-1500:]
            for l in r.stdout.splitlines():
                x=json.loads(l);x['repeat']=rep
                if x['kind']=='linkCase':counts['cases']+=1;counts['observedUpdates']+=x['observedUpdates']
                else:
                    assert x['target']>0 and x['targetPresentation']>0
                    counts['updates']+=1
                    if x['submitted']:
                        assert x['textureSame'] and x['arrival']<=x['submit']<=x['complete']
                        src=capture.sources(repo,seed,x['phase']);want=capture.encode(src,x['format'],s8,xr);raw=(out/x['file']).read_bytes()
                        x['outputSHA256']=capture.sha(raw);x['sourceSHA256']=capture.sha(src);raws[x['outputSHA256']]=raw
                        counts['submissions']+=1;counts['words']+=2048
                        if raw!=want:errors.append([seed,rep,x['format'],x['rate'],x['skipMode'],x['frame']])
                        if not x['callbacks']:counts['absentCallbacks']+=1
                        for c in x['callbacks']:
                            assert c['id']==x['drawableID']
                            counts['callbacks']+=1
                            if c['time']>0:
                                counts['positive']+=1
                                if c['time']<x['targetPresentation']:counts['beforeTargetPresentation']+=1
                            else:counts['zero']+=1
                    else:assert not x['callbacks'];counts['deliberatelySkipped']+=1
                rows.append(x)
    e=output;e.mkdir(parents=True,exist_ok=True)
    index={};chunks=[];pos=0
    for h,raw in sorted(raws.items()):index[h]=[pos,len(raw)];chunks.append(raw);pos+=len(raw)
    (e/'link-outputs.bin.gz').write_bytes(gzip.compress(b''.join(chunks),mtime=0))
    (e/'link-index.json').write_text(capture.dump(index))
    (e/'link-observations.json.gz').write_bytes(gzip.compress(capture.dump(rows).encode(),mtime=0))
    (e/'link-receipt.json').write_text(capture.dump(dict(counts=dict(counts),residualFrames=errors)))
    print(capture.dump(dict(counts=dict(counts),residualFrames=errors)))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("output",type=pathlib.Path);args=a.parse_args()
    run(pathlib.Path(__file__).resolve().parents[2],args.output)
