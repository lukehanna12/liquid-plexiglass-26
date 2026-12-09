"""Independent replay from declared public colors through every measured stage.
Never feed a captured optical attachment into the unconditional prediction.
"""
import argparse,collections,gzip,hashlib,json,struct,sys
from pathlib import Path
import capture as C
ROOT=C.ROOT;HERE=C.HERE;E=C.E
sha=C.sha
def dump(d):return C.dump(d)
def read(p):return json.loads(p.read_bytes())
def readgz(p):return json.loads(gzip.decompress(p.read_bytes()))
def record(path):
    seq,cs,mips,src,palettes,resolved=C.generate()
    files={};runs=[]
    def blob(p):
        b=p.read_bytes();h=sha(b);files[h]=b.hex();return h
    for rep in ('a','b'):
        r=path/rep
        rows=[]
        for c in cs:
            d=r/c['name']
            rows.append(dict(name=c['name'],files={p.name:blob(p) for p in sorted(d.glob('*.bin'))},drawable=blob(d/'drawable.json')))
        runs.append(dict(resolved=blob(r/'resolved.json'),rows=rows))
    E.mkdir(parents=True,exist_ok=False)
    (E/'native.json.gz').write_bytes(gzip.compress(dump(dict(runs=runs,blobs=files)),mtime=0))
    return verify(True)
def encode(b,fmt,s8,xr):
    f32=b''.join(struct.pack('<f',x) for x, in struct.iter_unpack('<e',b))
    return C.encoding.encode(f32,fmt,s8,xr)
def fixture_tsv(seqs,src,palettes,resolved,expected,outputs):
    def anim(a):
        k=a['kind'];ps=':'.join(map(str,a['controls']+[a['duration']])) if k=='cubic' else a['curve']+':'+str(a['duration']) if k=='circular' else ':'.join(map(str,C.old.params(a)))
        ws=[]
        for w in a.get('wrappers',[]):
            ws.append('r:'+('-' if w['count'] is None else str(w['count']))+':'+str(int(w['autoreverses'])) if w['kind']=='repeat' else w['kind']+':'+str(w['value']))
        return k+':'+ps+';'+(','.join(ws) or '-')
    token=lambda a:'-' if a is None else a
    tsv=[]
    for q in seqs:
        tsv.append(['Q',q['name']])
        for j,n in enumerate(q['sources']):
            for p,r in zip(palettes[n],resolved[n],strict=True):
                tsv.append(['P',p[0],','.join('%08x'%C.producer.w(x) for x in p[1:]),','.join('%08x'%x for x in r)])
            tsv.append(['I',j,C.old.raw(q['initials'][j]).hex(),src[n+'.bin'].hex()])
        for st in q['stages']:
            v=st['vertices'];tsv.append(['S',st['kind'],st['uniform'],st['edr'],int(st['bleed']),v[4],v[5],v[12],v[21],*st['scissor'],st.get('coverage',1),st['prefix'][4],st['prefix'][6],*(st.get('captureBase',['-','-']))])
        for tr in q['tracks']:tsv.append(['T',tr['stage'],tr['kind'],tr['from'],tr['to']])
        for f in q['frames']:
            v=f['visit'];r=['F',f['name'],f['time'],f['generation'],f['position'],int(f['logical']),int(f['finished']),f['cycle'],f['repeatStart']]
            if v is None:r+=['-']
            else:
                op=v['operations'];r += [v['eventID'],v['target'],token(v['root']['animation']),int(v['root']['disablesAnimations']),op[1]['value'],token(op[2]['animation']) if len(op)==4 else 'none',int(v['merge']),*(anim(x['animation']) for x in v['animations'])]
            tsv.append(r)
            for b in expected[f['name']]:tsv.append(['A',b])
            tsv.append(['D',f['formatIndex'],outputs[f['name']]])
    return ''.join('\t'.join(map(str,r))+'\n' for r in tsv).encode()
def verify(recording=False):
    seq,cs,mips,src,palettes,resolved=C.generate()
    corpus=readgz(E/'native.json.gz');blobs={h:bytes.fromhex(s) for h,s in corpus['blobs'].items()}
    assert all(sha(v)==k for k,v in blobs.items())
    assert len(corpus['runs'])==2
    seen=set();stats=collections.Counter();expected={};outputs={};formats=collections.Counter()
    s8,xr=C.encoding.tables(ROOT)
    def get(h):seen.add(h);return blobs[h]
    for run in corpus['runs']:
        r=json.loads(get(run['resolved']))
        assert r==resolved
        stats['publicResolvedWords']+=sum(4*len(v) for v in r.values())
        assert len(run['rows'])==len(cs)
    for j,c in enumerate(cs):
        n=c['name'];source=c['sources'][0];fmt=C.encoding.FORMATS[c['formatIndex']];unit=1 if c['formatIndex'] in (1,2) else 2
        exp,cap=C.fb.expected(c,mips,src);orig=C.old.predict(mips[source],src[source+'.bin'])
        native=encode(C.old.raw(exp[-1]),fmt,s8,xr)
        expected[n]=[C.old.raw(a).hex() for a in exp];outputs[n]=native.hex()
        files={'public-source.bin':(src[source+'.bin'],'source',2),'public-initial.bin':(C.old.raw(c['initial']),'initial',2),'drawable.bin':(native,'drawable',unit)}
        files.update({f'original-0-{k}.bin':(C.old.raw(v),'mips',2) for k,v in enumerate(orig)})
        files.update({f'stage-{k}.bin':(C.old.raw(v),'stage',2) for k,v in enumerate(exp)})
        files.update({f'capture-{k}-{l}.bin':(C.old.raw(v),'recapture',2) for k,ls in cap.items() for l,v in enumerate(ls)})
        formats[fmt]+=1
        for run in corpus['runs']:
            row=run['rows'][j];assert row['name']==n and set(row['files'])==set(files)
            for p,(want,kind,width) in files.items():
                actual=get(row['files'][p]);assert actual==want,(n,p)
                stats[kind+'Words']+=len(want)//width
            v=json.loads(get(row['drawable']))
            assert v['formatIndex']==c['formatIndex'] and v['sourceFormat']==115 and v['format']==[115,80,81,552,553][c['formatIndex']]
            assert v['width']==64 and v['height']==4 and v['textureSame'] and not v['opaque']
            assert v['acquireStart']<=v['acquired']<=v['submit']<=v['complete'] and 0<v['gpuStart']<=v['gpuEnd']
            assert v['currentHeadroom']>=1 and v['potentialHeadroom']>=v['currentHeadroom']
            assert len(v['callbacks'])==1
            t=v['callbacks'][0];assert t['id']==v['drawableID'] and t['callbackTime']>=v['submit']
            stats['submissions']+=1;stats['callbacks']+=1
            if t['time']>0:stats['positive']+=1
            else:assert t['time']==0;stats['zero']+=1
    assert seen==set(blobs)
    assert dict(stats)==dict(publicResolvedWords=3072,sourceWords=458752,initialWords=114688,drawableWords=114688,mipsWords=602112,stageWords=458752,recaptureWords=602112,submissions=112,callbacks=112,zero=112)
    fixture=dict(sequences=seq,sourceWords={k[:-4]:C.old.words(v) for k,v in src.items()},palettes=palettes,resolved=resolved,expected=[dict(name=n,stages=v) for n,v in expected.items()],output=outputs)
    data=dump(fixture);tsv=fixture_tsv(seq,src,palettes,resolved,expected,outputs)
    if recording:
        (E/'fixture.json.gz').write_bytes(gzip.compress(data,mtime=0));(E/'fixture.tsv').write_bytes(tsv)
    else:
        assert gzip.decompress((E/'fixture.json.gz').read_bytes())==data and (E/'fixture.tsv').read_bytes()==tsv
    sources=[*sorted(HERE.glob('*.py')),*sorted(HERE.glob('*.m')),*sorted(HERE.glob('*.h')),ROOT/'native/temporal-frame-v1/Probe.swift',ROOT/'native/temporal-frame-v1/replay.py',ROOT/'native/spatial-frame-v1/Capture.m',ROOT/'native/spatial-frame-v1/Capture.h',ROOT/'native/spatial-frame-v1/feedback.py',ROOT/'native/spatial-frame-v1/spatial_replay.py',ROOT/'native/output-producer-v1/verify.py',ROOT/'native/display-present-v1/capture.py',ROOT/'evidence/qualification/native-output-producer-v1/manifest.json',ROOT/'evidence/qualification/native-bgra8-output-frontier/witness.json',ROOT/'evidence/qualification/native-xr-frontier/witness.json']
    for p in ['scripts/native-cross-stage-v1-gpu-check.mjs','scripts/cross-stage-fixtures.mjs','tests/native-cross-stage-v1.test.mjs','tests/native_temporal_frame.rs','web/api-core.mjs','rust/compositor.rs','scripts/temporal-frame-fixtures.mjs','web/output-color.mjs','web/output-encoding.wgsl','web/backdrop-feedback.mjs','rust/backdrop_feedback.rs','rust/output_color.rs']:
        if (ROOT/p).exists():sources.append(ROOT/p)
    result=dict(target='25F80 / Apple M2 / G14G',cases=len(cs),sequences=len(seq),repeatRuns=2,counts=dict(stats),formats=dict(formats),uniqueBlobs=len(blobs),fixtureSHA256=sha(data),tsvSHA256=sha(tsv),sourceSHA256={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in sources},inputs={p.name:sha(p.read_bytes()) for p in sorted(E.iterdir()) if p.is_file() and p.name!='receipt.json'},scope='Fresh public SwiftUI color resolution and Float32 premultiplication, authored half source arrangement, explicit resolved transaction/animation and straight geometry projection, actual native compute and optical/appearance draw chain, same live final attachment to owned drawable. No automatic private source/material/event/clock selection, active display transform or positive presentation.')
    for name,native in [('physical-gpu.json',True),('portable-gpu.json',False)]:
        p=E/name
        if not p.exists():
            if not native:continue # actual portable execution is mandatory in hosted CI
            raise AssertionError('missing '+name)
        v=read(p);assert v['native']==native and v['fixtureSHA256']==sha(data) and v['stats']['frames']==56 and v['stats']['words']==229376 and v['outputWords']==57344 and v['colorWords']==1536 and not v['residuals']
        assert v['adapter']['vendor']=='apple' and not v['adapter']['isFallbackAdapter'] if native else v['adapter']['architecture']=='swiftshader' and v['adapter']['isFallbackAdapter']
    if recording:(E/'receipt.json').write_bytes(dump(result))
    else:assert read(E/'receipt.json')==result
    print(json.dumps({k:v for k,v in result.items() if k not in ('sourceSHA256','inputs')},sort_keys=True))
    return result
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--capture',type=Path);p.add_argument('--record',action='store_true');a=p.parse_args()
    if a.capture:record(a.capture)
    else:verify(a.record)
