#!/usr/bin/env python3
import collections,gzip,hashlib,json,pathlib,subprocess,tempfile,sys
def sha(b):return hashlib.sha256(b).hexdigest()
def diff(a,b):
    assert len(a)==len(b)==160*112*8
    m=bytes(a[i:i+8]!=b[i:i+8] for i in range(0,len(a),8))
    q=[i for i,x in enumerate(m) if x]
    return dict(pixels=len(q),bbox=[min(i%160 for i in q),min(i//160 for i in q),max(i%160 for i in q)+1,max(i//160 for i in q)+1] if q else None,maskHash=sha(m),lanes=[sum(a[i*8+j*2:i*8+j*2+2]!=b[i*8+j*2:i*8+j*2+2] for i in q) for j in range(4)])
cases=[]
def case(n,a,b,geometry=0,shift=0,reset=False,fixed=True,warmup=.22,palette=0):
    cases.append(dict(name=n,a=a,b=b,geometry=geometry,shift=shift,reset=reset,fixed=fixed,warmup=warmup,palette=palette))
# Discovery isolates the two glass types and their ordering.
case('identity',2,2)
case('clear-only',-1,0)
case('regular-only',-1,1)
case('clear-regular',0,1)
case('regular-clear',1,0)
case('clear-clear',0,0)
case('regular-regular',1,1)
case('regular-only-left',1,-1)
# Prospectively assigned controls change geometry, position, background and time.
case('regular-shift',-1,1,shift=-18)
case('regular-rectangle',-1,1,geometry=1)
case('regular-palette',-1,1,palette=1)
case('regular-wait',-1,1,warmup=.8)
case('regular-stepped',-1,1,fixed=False)
case('regular-reset',-1,1,reset=True)
case('clear-regular-reset',0,1,reset=True)
case('identity-reset',2,2,reset=True)
case('regular-warm40',-1,1,warmup=.04)
case('regular-warm100',-1,1,warmup=.10)
case('regular-warm400',-1,1,warmup=.40)
case('regular-warm600',-1,1,warmup=.60)
case('regular-warm1000',-1,1,warmup=1.0)
case('regular-warm1500',-1,1,warmup=1.5)
if len(sys.argv)!=2:raise SystemExit('usage: capture.py OUTPUT_DIRECTORY')
with tempfile.TemporaryDirectory(prefix='lp26-pass20c-native-public-') as d:
    p=pathlib.Path(d);s=pathlib.Path(__file__).with_name('Owned.swift')
    subprocess.run(['swiftc','-O',str(s),'-o',str(p/'probe')],check=True)
    (p/'cases.json').write_text(json.dumps(cases))
    for r in ('a','b'):
        subprocess.run([str(p/'probe'),str(p/'cases.json'),str(p/r)],check=True)
    results=[];unique={}
    for c in cases:
        n=c['name'];a=[(p/'a'/n/('frame-%d.bin'%i)).read_bytes() for i in range(5)];b=[(p/'b'/n/('frame-%d.bin'%i)).read_bytes() for i in range(5)]
        for raw in a+b:unique[sha(raw)]=raw
        results.append(dict(case=c,firstNonzero=[next((i for i,x in enumerate(z) if any(x)),None) for z in (a,b)],repeat=[diff(x,y) for x,y in zip(a,b)],within=[[diff(z[i-1],z[i])['pixels'] for i in range(1,5)] for z in (a,b)],hashes=[[sha(x) for x in z] for z in (a,b)]))
    out=pathlib.Path(sys.argv[1])
    out.mkdir(parents=True,exist_ok=True)
    offset=0;index={};chunks=[]
    for h,raw in sorted(unique.items()):
        index[h]=[offset,len(raw)]
        offset+=len(raw);chunks.append(raw)
    raw=gzip.compress(b''.join(chunks),compresslevel=6,mtime=0)
    (out/'centered-words.bin.gz').write_bytes(raw)
    (out/'centered-index.json').write_text(json.dumps(index,sort_keys=True,indent=2)+'\n')
    receipt=dict(target='25F80 / Apple M2 / G14G',scope='Owned public CARenderer, centered in NSScreen.visibleFrame, inactive; no guarantee of unrelated-window nonocclusion. First zero frame excluded from populated comparisons. No private state captured.',cases=results,rawArchiveSHA256=sha(raw),indexSHA256=sha((out/'centered-index.json').read_bytes()),probeSHA256=sha(s.read_bytes()),runnerSHA256=sha(pathlib.Path(__file__).read_bytes()))
    (out/'centered-observation.json').write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    print(json.dumps(dict(cases=len(results),repeatExact=sum(x['pixels']==0 for c in results for x in c['repeat']),populatedPairs=sum(c['firstNonzero']==[1,1] for c in results)*4,uniqueFrames=len(unique),rawArchiveBytes=len(raw))))
