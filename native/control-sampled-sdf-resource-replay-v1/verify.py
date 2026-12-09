"""Join actual retained geometry words to a separately executed owned native consumer."""
import gzip,hashlib,json,struct,math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-sampled-sdf-resource-replay-v1'
S=ROOT/'evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz'
C=ROOT/'evidence/qualification/control-sampled-sdf-consumer-v1'
def req(v,m):
    if not v:raise ValueError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def half(x):
    try:return struct.unpack('<e',struct.pack('<e',x))[0]
    except OverflowError:return math.copysign(math.inf,x)
def word(x):return struct.unpack('<H',struct.pack('<e',x))[0]
def decode(x):return struct.unpack('<e',struct.pack('<H',x))[0]
def read(p):return json.loads(gzip.decompress(p.read_bytes()))
def run():
    states={r['kind']:r for r in read(S)}
    prior=read(C/'observations.json.gz')[0]['case']['uniform']
    rows=read(E/'readbacks.json.gz');req(len(rows)==12,'replay cases')
    fixtures={};details=[];total=partial=overAlpha=0;maxAlpha=maxCoverage=0;origins=set()
    for r in rows:
        c=r['case'];o=c['origin'];s=states[o['kind']]
        event=next(e for e in s['events'] if e['seq']==o['seq'])
        req(event['event']=='snapshot' and event['kind']=='attachment' and event['texture']['id']==o['texture'] and event['file']==o['file'],'provider identity')
        req(event['texture']['label']=='com.apple.coreanimation.surface','provider resource')
        raw=bytes.fromhex(s['words'][o['file']]);req(sha(raw)==o['sha256'],'provider bytes');origins.add(o['sha256'])
        w,h=c['width'],c['height'];req([w,h]==[event['width'],event['height']] and len(raw)==w*h*8,'resource dimensions')
        req(c['uniform']==prior and c['source'] in ([0x3000,0x3400,0x3800,0x3c00],[0x3a00,0x3800,0x3400,0x3c00]),'declared face-only operands')
        req(r['a']==r['b'],'repeatability')
        native=list(struct.iter_unpack('<4H',bytes.fromhex(r['a'])))
        field=list(struct.iter_unpack('<4e',raw));color=list(map(decode,c['source']))
        p=0
        req(len(native)==len(field),'output count')
        for i,(d,g,b,a) in enumerate(field):
            req(all(map(math.isfinite,(d,g,b,a))) and 0<=a<=1.0625,'field finite')
            x,y=i%w,i//w;px,py=x//2*2,y//2*2
            dx=abs(half(field[y*w+px+1][0]-field[y*w+px][0]));dy=abs(half(field[(py+1)*w+x][0]-field[py*w+x][0]))
            overAlpha+=a>1;maxAlpha=max(maxAlpha,a)
            width=half(dx+dy)
            coverage=half(a*half(min(1,max(0,.5+half(-d/max(width,decode(0x068e)))))))
            maxCoverage=max(maxCoverage,coverage)
            want=tuple(word(v*coverage) for v in color)
            req(want==native[i],c['name']+' exact replay')
            k=(word(d),word(width),word(a));v=native[i][3]
            req(k not in fixtures or fixtures[k]==v,'conflicting coverage witness')
            fixtures[k]=v
            p+=0<coverage<1
        total+=len(native)*4;partial+=p
        details.append(dict(name=c['name'],origin=o,words=len(native)*4,partialSamples=p,outputHash=sha(bytes.fromhex(r['a']))))
    req(len(origins)==6 and total==491520 and partial>0,'nonvacuous coverage')
    # Compact exact alpha fixture keyed by resolved explicit half inputs.
    text=''.join('\t'.join(map(str,(*k,v)))+'\n' for k,v in sorted(fixtures.items())).encode()
    receipt=dict(cases=12,geometryResources=6,words=total,differences=0,partialSamples=partial,coverageTuples=len(fixtures),inputAlphaAboveOneSamples=overAlpha,maxInputAlpha=maxAlpha,maxOutputCoverage=maxCoverage,fixtureSHA256=sha(text),details=details,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in [S,C/'SampledConsumer.swift',C/'observations.json.gz',C/'variable_blur_vert_lph.ll',E/'readbacks.json.gz']})
    import sys
    p=E/'receipt.json';f=E/'coverage.tsv'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n');f.write_bytes(text)
    else:req(json.loads(p.read_text())==receipt and f.read_bytes()==text,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('details','sourceHashes')})
if __name__=='__main__':run()
