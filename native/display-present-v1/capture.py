#!/usr/bin/env python3
"""Fresh owned public drawable controls; no private/system readback."""
import argparse,base64,bisect,collections,gzip,hashlib,json,math,os,pathlib,struct,subprocess,tempfile
ROOT=pathlib.Path(__file__).resolve().parent
BASE='83feef33114799465a8fda2691a2f8dbecb82efd'
URL='https://github.com/lukehanna12/liquid-plexiglass-26.git'
W,H=64,8
FORMATS=('rgba16Float','bgra8Unorm','bgra8Unorm_sRGB','bgra10XR','bgra10XR_sRGB')
sha=lambda b:hashlib.sha256(b).hexdigest()
def dump(d):return json.dumps(d,sort_keys=True,indent=2)+'\n'
def fw(x):return struct.unpack('<I',struct.pack('<f',x))[0]
def fv(w):return struct.unpack('<f',struct.pack('<I',w))[0]
def hv(w):return struct.unpack('<e',struct.pack('<H',w))[0]
def hw(v):
    try:return struct.unpack('<H',struct.pack('<e',v))[0]
    except OverflowError:return 0xfc00 if v<0 else 0x7c00
def clamp(x,a,b):return min(b,max(a,x))
def tables(repo):
    return (json.loads((repo/'evidence/qualification/native-bgra8-output-frontier/witness.json').read_text())['thresholds'],json.loads((repo/'evidence/qualification/native-xr-frontier/witness.json').read_text())['formats']['bgra10XR_sRGB']['thresholds'])
def sources(repo,seed,phase):
    s8,xr=tables(repo)
    # Retained Pass 32 resolved consumer output is an explicit successor input,
    # never a prediction of its own output. Prior tone-map replay separately proves these words.
    raw=(repo/'evidence/qualification/native-display-edr-v1/consumer.bin').read_bytes()
    tone=list(struct.iter_unpack('<23I',raw))
    out=[]
    for y in range(H):
        for x in range(W):
            if y<4:
                # Identical 4x4 patches with varied fractional code, signed/EDR and alpha.
                k=x//4
                v=(((k*17+seed*31+phase*7)%255)+.5)/255
                u=(((k*41+seed*19+phase*11)%510)+.5)/510
                a=[0,.125,.5,1][(k+seed+phase)%4]
                rgb=[v,u,(k-4+phase)/8]
                if k>=12:
                    t=tone[(seed*383+phase*71+k*13)%len(tone)][-3:]
                    rgb=list(map(fv,t));a=1
                out.extend(map(fw,[*rgb,a]))
            else:
                # Discriminating neighborhoods of all retained BGRA8 transfer steps,
                # XR transitions and linear ties. Layout changes between seeds/phases.
                i=(y-4)*W+x
                k=(i*73+seed*83+phase*47)%255
                delta=(-1,0,1)[(i+phase+seed)%3]
                a=fw(((i*19+seed*5)%255+.5)/255)
                r=s8[k]+delta
                h=xr[(i*131+seed*29+phase*101)%len(xr)]
                g=fw(hv(h))+delta
                if i%5==0:g|=0x80000000
                b=fw(((i*67+phase*17)%511-127+.5)/510)
                out.extend([r,g,b,a])
    return struct.pack('<%dI'%len(out),*out)
def encode(src,fmt,s8,xr):
    out=bytearray()
    for v in struct.iter_unpack('<4f',src):
        if fmt==FORMATS[0]:
            h=[hw(x) for x in v];out.extend(struct.pack('<4H',*(w-int(abs(hv(w))>abs(x)) for w,x in zip(h,v))));continue
        b=[v[2],v[1],v[0],v[3]]
        if fmt in FORMATS[1:3]:
            out.extend((0 if fw(x)>>31 else bisect.bisect_right(s8,fw(x))) if fmt==FORMATS[2] and i!=3 else clamp(round(255*x),0,255) for i,x in enumerate(b));continue
        b[3]=clamp(b[3],0,1);codes=[]
        for i,x in enumerate(b):
            h=hw(x)
            if fmt==FORMATS[4] and i!=3:
                c=bisect.bisect_right(xr,h&0x7fff);q=384-c if h>>15 else 384+c
            else:
                z=hv(h);q=(0 if z<0 else 1023) if math.isinf(z) else round(384+510*z)
            codes.append(clamp(q,0,1023)<<6)
        out.extend(struct.pack('<4H',*codes))
    return bytes(out)
def analyze(repo,rows,blobs):
    s8,xr=tables(repo);counts=collections.Counter();formats=collections.defaultdict(collections.Counter);errors=[];states=set();seen=set();bycase=collections.defaultdict(list)
    for row in rows:
        seed,rep,fmt,cadence=(row[k] for k in ('seed','repeat','format','cadence'))
        if row['kind']!='frame':counts[row['kind']]+=1;continue
        frame=row['frame'];key=(seed,rep,fmt,cadence,frame);assert key not in seen;seen.add(key)
        assert row['phase']==frame//3 and row['width']==W and row['height']==H and row['sourceTransportExact'] and row['textureSame']
        assert row['metalFormat']==[115,80,81,552,553][FORMATS.index(fmt)]
        assert row['acquireStart']<=row['acquired']<=row['submit']<=row['complete']
        assert row['gpuStart']<=row['gpuEnd'] and row['gpuStart']>0
        assert row['requested']==(row['submit']+.045 if cadence else 0)
        st=row['state'];assert st['visible'] and st['insideVisibleFrame'] and not any(st[k] for k in ('key','main','active'))
        assert st['displaySync'] and st['maxDrawables']==3
        states.add((st['current'],st['potential'],st['reference']))
        src=sources(repo,seed,row['phase']);assert sha(src)==row['sourceSHA256']
        pred=encode(src,fmt,s8,xr);raw=blobs[row['outputSHA256']];assert len(raw)==len(pred)
        f=formats[fmt];f['frames']+=1;f['words']+=W*H*4
        unit=1 if fmt in FORMATS[1:3] else 2
        diff=sum(raw[i:i+unit]!=pred[i:i+unit] for i in range(0,len(raw),unit));f['residuals']+=diff
        if diff:errors.append([seed,rep,fmt,cadence,frame,diff])
        # 16 distinct spatial patches, repeated across 4x4 pixels.
        stride=unit*4
        for k in range(16):
            patch=[raw[(y*W+x)*stride:(y*W+x+1)*stride] for y in range(4) for x in range(k*4,k*4+4)]
            f['constantPatchResidualPixels']+=sum(p!=patch[0] for p in patch)
            f['constantPatchPixels']+=len(patch)
        cbs=row['callbacks'];counts['callbacks']+=len(cbs)
        if not cbs:counts['absentCallbacks']+=1
        for c in cbs:
            assert c['id']==row['drawableID'];assert c['callbackTime']>=row['submit']
            if c['time']>0:
                assert c['time']>=row['submit']
                counts['positivePresentation']+=1
                if cadence:
                    counts['scheduledPositive']+=1
                    if c['time']<row['requested']:counts['beforeRequested']+=1
            else:counts['zeroPresentation']+=1
        bycase[(seed,rep,fmt,cadence)].append(row)
    for k,rr in bycase.items():
        assert [r['frame'] for r in rr]==list(range(len(rr)))
        serials=[c['serial'] for r in rr for c in r['callbacks']]
        assert len(serials)==len(set(serials))
        for a,b in zip(rr,rr[1:]):
            if a['phase']==b['phase']:
                counts['sameSourceTemporalPairs']+=1
                if a['outputSHA256']!=b['outputSHA256']:counts['temporalResidualPairs']+=1
            else:
                counts['changedSourcePairs']+=1
                if a['outputSHA256']!=b['outputSHA256']:counts['changedOutputPairs']+=1
    pairs=collections.defaultdict(list)
    for row in rows:
        if row['kind']=='frame':pairs[tuple(row[k] for k in ('seed','format','phase'))].append(row['outputSHA256'])
    counts['crossCadenceRepeatGroups']=len(pairs)
    counts['crossCadenceRepeatResidualGroups']=sum(len(set(v))!=1 for v in pairs.values())
    return dict(counts=dict(counts),formats={k:dict(v) for k,v in formats.items()},residualFrames=errors,headroomStates=sorted(states))
def capture(repo,probe,out):
    out.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='lp26-pass33-owned-') as d:
        d=pathlib.Path(d);inp=d/'input';inp.mkdir()
        for seed in range(2):
            for phase in range(2):(inp/f'source-{seed}-{phase}.bin').write_bytes(sources(repo,seed,phase))
        exe=d/'probe'
        cc=subprocess.run(['clang','-O2','-fobjc-arc','-framework','AppKit','-framework','Foundation','-framework','QuartzCore','-framework','Metal',str(probe),'-o',str(exe)],capture_output=True,text=True)
        if cc.returncode:raise RuntimeError(cc.stderr[-5000:])
        rows=[];blobs={}
        for seed in range(2):
            for rep in range(2):
                path=d/f'run-{seed}-{rep}';path.mkdir()
                run=subprocess.run([str(exe),str(inp),str(path),str(seed)],capture_output=True,text=True)
                if run.returncode:raise RuntimeError(str(run.returncode)+' '+run.stderr[-2500:]+' '+run.stdout[-1000:])
                for line in run.stdout.splitlines():
                    r=json.loads(line);r['repeat']=rep
                    if r['kind']=='frame':
                        raw=(path/r['file']).read_bytes();h=sha(raw);blobs[h]=raw;r['outputSHA256']=h;r['sourceSHA256']=sha(sources(repo,seed,r['phase']))
                    rows.append(r)
        summary=analyze(repo,rows,blobs)
        raw=b'';index={}
        for h,v in sorted(blobs.items()):index[h]=[len(raw),len(v)];raw+=v
        (out/'output.bin.gz').write_bytes(gzip.compress(raw,mtime=0))
        (out/'index.json').write_text(dump(index))
        (out/'observations.json.gz').write_bytes(gzip.compress(dump(rows).encode(),mtime=0))
        summary['files']={p.name:sha(p.read_bytes()) for p in sorted(out.iterdir())}
        summary['sourceSHA256']={f'{s}-{p}':sha(sources(repo,s,p)) for s in range(2) for p in range(2)}
        summary['target']='25F80 / Apple M2 / G14G'
        summary['scope']='Owned public CAMetalDrawable texture before presentation. Callbacks and timestamps are not post-compositor pixels. No private/system state capture.'
        (out/'receipt.json').write_text(dump(summary))
        print(dump(summary))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("output",type=pathlib.Path);args=a.parse_args()
    capture(pathlib.Path(__file__).resolve().parents[2],pathlib.Path(__file__).with_name("Owned.m"),args.output)
