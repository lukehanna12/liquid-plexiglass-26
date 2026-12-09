"""Check recorded public texture readbacks against writer and consumer identities."""
import gzip, hashlib, json, struct, importlib.util, copy
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-offscreen-resource-words-v1'
P=ROOT/'native/control-offscreen-provider-v1/verify.py'
spec=importlib.util.spec_from_file_location('prior',P);prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
require=prior.require
def sha(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(gzip.decompress(p.read_bytes()))
def inspect(r,b):
    t=r['trace'];ev=t['events.json'];words={k:bytes.fromhex(v) for k,v in r['words'].items()}
    out=prior.inspect(dict(case=r['case'],trace=t,baseline=b['baseline']))
    target=ev[0]['texture']['id'];enc={};writers={};captures=[];mips=[];outputs=[];sources=[];slider=[];frame=-1
    n=0
    for x in ev:
        e=x['event'];i=x.get('enc')
        if e=='frame':frame=x['index']
        elif e in ('render','compute','blit'):
            enc[i]=dict(attachments=x.get('attachments',[]),tex={},p='',ended=False)
        elif e=='pipeline':enc[i]['p']=x['label']
        elif e=='texture':enc[i]['tex'][(x['stage'],x['index'])]=x['texture']['id']
        elif e=='end':enc[i]['ended']=True
        elif e=='snapshot':
            require(enc[i]['ended'],'snapshot precedes encoder end')
            data=words[x['file']];require(len(data)==x['width']*x['height']*8,'unexpected readback size')
            n+=len(data)//2
            label=x['texture']['label'];tid=x['texture']['id']
            rec=dict(id=tid,frame=frame,seq=x['seq'],hash=sha(data),size=[x['width'],x['height']],level=x['level'])
            if x['kind']=='attachment':
                require(any(a['texture']['id']==tid and a['slot']==x['slot'] for a in enc[i]['attachments']),'readback attachment mismatch')
            writers[(tid,x['level'])]=(rec,data)
            if tid==target:outputs.append((rec,data))
            elif label=='com.apple.coreanimation.ImageCaptureBackdrop':captures.append((rec,data))
            elif x['kind']=='compute-destination':mips.append((rec,data))
            elif label=='com.apple.coreanimation.ImageOffscreen':sources.append((rec,data))
        elif e in ('draw','indexed'):
            s=enc[i];tid=s['tex'].get(('fragment',3));dest=next((a['texture']['id'] for a in s['attachments'] if a['slot']==0),None)
            if r['case'].startswith('slider-') and dest==target and (tid,0) in writers:
                rec,data=writers[(tid,0)]
                if any(a['id']==tid for a,_ in sources):
                    require(rec['seq']<x['seq'] and rec['frame']==frame,'slider source writer order')
                    slider.append(dict(frame=frame,seq=x['seq'],source=tid,writer=rec['seq'],hash=rec['hash']))
    require(len(words)==sum(e['event']=='snapshot' for e in ev),'orphan readbacks')
    require(len(outputs)>=2,'missing output')
    for rec,data in outputs[-2:]:require(rec['hash']==t['result.json']['hashes'][rec['frame']],'stored final target mismatch')
    if out['glassDraws']:
        require(len(captures)==1 and len(mips)==2 and len(outputs)==3,'glass snapshot coverage')
        source=outputs[0][1];word=source[:8]
        require(source==word*(len(source)//8),'uniform source control')
        cap=captures[0][1];valid=sum(x==word for x in (cap[i:i+8] for i in range(0,len(cap),8)))
        require(valid>0,'no observed background words in capture')
        for rec,data in mips:require(data==word*(len(data)//8),'mip content not source constant')
        for draw in out['glassDraws']:
            require(all(rec['id']==draw['source'] and rec['seq']<draw['seq'] for rec,_ in mips),'mip readback not joined to draw')
        out['constantMipWords']=sum(len(data)//2 for _,data in mips)
        out['captureMatchingPixels']=valid
        out['mipHashes']=[rec['hash'] for rec,_ in mips]
    else:require(not captures and not mips,'unexpected glass resources')
    if r['case'].startswith('slider-'):
        require(len(sources)==6 and len({x['id'] for x,_ in sources})==3,'slider source count')
        require({(s['frame'],s['source']) for s in slider}=={(a['frame'],a['id']) for a,_ in sources},'unconsumed slider resource')
        for tid in {a['id'] for a,_ in sources}:
            require(len({a['hash'] for a,_ in sources if a['id']==tid})==1,'slider writer changed between settled frames')
        out['sliderProviderHashes']=sorted({a['hash'] for a,_ in sources})
        out['sliderConsumerJoins']=slider
    out['readbackWords']=n;out['readbacks']=len(words)
    return out
def main():
    rows=load(E/'observations.json.gz');baseline={r['case']:r for r in load(prior.E/'observations.json.gz')}
    require(len(rows)==len(baseline)==20,'case count')
    out=[inspect(r,baseline[r['case']]) for r in rows]
    for level in ('0.125','0.875'):
        require(len({tuple(r['mipHashes']) for r in out if 'mipHashes' in r and r['case'].endswith(level)})==1,'shared mip result differs')
    slides=[r for r in out if 'sliderProviderHashes' in r];require(len(slides)==2 and slides[0]['sliderProviderHashes']==slides[1]['sliderProviderHashes'],'slider background invariance')
    sample=next(r for r in rows if r['case']=='regular-0.125')
    bad=copy.deepcopy(sample);x=next(e for e in bad['trace']['events.json'] if e['event']=='snapshot' and e['kind']=='compute-destination');key=x['file'];bad['words'][key]='0000'+bad['words'][key][4:]
    try:inspect(bad,baseline[bad['case']])
    except ValueError:pass
    else:raise ValueError('corrupted mip accepted')
    receipt=dict(cases=len(out),readbacks=sum(r['readbacks'] for r in out),readbackWords=sum(r['readbackWords'] for r in out),constantMipWords=sum(r.get('constantMipWords',0) for r in out),glassDraws=sum(len(r['glassDraws']) for r in out),sliderConsumerJoins=sum(len(r.get('sliderConsumerJoins',[])) for r in out),snapshotFrameHashMatches=60,details=out,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in [E/'Snapshot.swift',E/'observations.json.gz',prior.E/'observations.json.gz',P,ROOT/'native/compositor-lineage-v1/Trace.m',ROOT/'native/compositor-lineage-v1/Trace.h']})
    import sys
    path=E/'receipt.json'
    if '--record' in sys.argv:path.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    else:require(json.loads(path.read_text())==receipt,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('details','sourceHashes')})
if __name__=='__main__':main()
