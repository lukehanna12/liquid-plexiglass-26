"""Owned sampled-SDF face coverage diagnostic; not an automatic native geometry producer."""
import gzip,hashlib,json,struct
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-sampled-sdf-consumer-v1'
AIR=ROOT/'evidence/oracle/model/foundation/canonical_evidence/records/glass_background_no_bleed_lph.ssa.json.gz'
def req(v,m):
    if not v:raise ValueError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def hword(x):return struct.unpack('<H',struct.pack('<e',x))[0]
def hfloat(x):return struct.unpack('<e',struct.pack('<H',x))[0]
def run():
    ir=(E/'variable_blur_vert_lph.ll').read_text()
    for s in ('%27 = fmul fast <2 x float> %26, %1','%29 = fadd fast <2 x float> %27, %28','%30 = getelementptr inbounds <4 x float>, <4 x float> addrspace(2)* %4, i64 1','%33 = fmul fast <2 x float> %32, %2','%35 = fadd fast <2 x float> %33, %34'):
        req(s in ir,'vertex transport')
    a=json.loads(gzip.decompress(AIR.read_bytes()))
    code='\n'.join(x['ir'] for b in a['functions'][0]['blocks'] for x in b['instructions'])
    for s in ('%10 = extractelement <4 x half> %9, i64 0','%11 = tail call fast half @air.fwidth.f16(half %10)','%19 = extractelement <4 x half> %9, i64 3','%20 = fmul fast half %19, %18','%31 = shufflevector <4 x half> %9, <4 x half> poison, <2 x i32> <i32 1, i32 2>'):req(s in code,'consumer contract')
    reflection=[json.loads(x) for x in (E/'reflection.log').read_text().splitlines() if x.startswith('{')]
    req(len(reflection)==2,'reflection coverage')
    base=next(x for x in reflection if x['fragment']=='glass_background_no_bleed_lph')
    sdf=next(x for x in reflection if x['fragment']=='glass_background_sdf_no_bleed_lph')
    req({(x['index'],x['name']) for x in base['fragmentArguments'] if x['type']==2}=={(3,'source_texture'),(4,'sdf_texture')},'sampled texture slots')
    req(next(x for x in base['fragmentArguments'] if x['index']==1)['size']==224 and next(x for x in sdf['fragmentArguments'] if x['index']==1)['size']==272,'uniform layouts')
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    req(len(rows)==64 and len({r['case']['name'] for r in rows})==64,'case coverage')
    words=diffs=initialDiffs=partial=zero=full=0
    details=[]
    for r in rows:
        c=r['case'];w,h=c['width'],c['height'];req((w,h)==(16,8),'size')
        req(r['correctedA']==r['correctedB'] and r['initialA']==r['initialB'],'repeatability')
        u=bytes(c['uniform']);req(len(u)==224 and all(u[i:i+2]==b'\0\0' for i in (180,182,190,194,200,208)),'face-only operands')
        field=[tuple(map(hfloat,c['words'][i:i+4])) for i in range(0,len(c['words']),4)]
        color=list(map(hfloat,c['source']));req(color[3]==1,'opaque uniform source')
        want=[];p=0
        for i,(d,g,b,alpha) in enumerate(field):
            x,y=i%w,i//w;px,py=x//2*2,y//2*2
            dx=abs(field[y*w+px+1][0]-field[y*w+px][0]);dy=abs(field[(py+1)*w+x][0]-field[py*w+x][0])
            coverage=alpha*min(1,max(0,.5-d/max(dx+dy,hfloat(0x068e))))
            want.extend(hword(v*coverage) for v in color)
            if 0<coverage<1:p+=1
            elif coverage==0:zero+=1
            else:full+=1
        expected=struct.pack('<'+'H'*len(want),*want)
        actual=bytes.fromhex(r['correctedA']);initial=bytes.fromhex(r['initialA'])
        req(len(actual)==len(initial)==len(expected),'output length')
        d=sum(a!=b for a,b in zip(struct.iter_unpack('<H',actual),struct.iter_unpack('<H',expected)))
        di=sum(a!=b for a,b in zip(struct.iter_unpack('<H',initial),struct.iter_unpack('<H',expected)))
        req(d==0,c['name']+' corrected words')
        if c['name'].startswith('ramp'):req(di>0,c['name']+' invalid setup negative')
        words+=len(want);diffs+=d;initialDiffs+=di;partial+=p
        details.append(dict(name=c['name'],words=len(want),differences=d,initialDiagnosticDifferences=di,partialSamples=p,outputHash=sha(actual)))
    req(partial>0 and zero>0 and full>0,'nonvacuous coverage')
    receipt=dict(cases=64,constantCases=40,rampCases=24,words=words,differences=diffs,initialDiagnosticDifferences=initialDiffs,partialSamples=partial,zeroSamples=zero,fullSamples=full,details=details,librarySHA256=(E/'library.sha256').read_text().strip(),sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in [*sorted(E.glob('*.swift')),E/'variable_blur_vert_lph.ll',E/'reflection.log',E/'observations.json.gz',AIR]})
    import sys
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    else:req(json.loads(p.read_text())==receipt,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('details','sourceHashes')})
if __name__=='__main__':run()
