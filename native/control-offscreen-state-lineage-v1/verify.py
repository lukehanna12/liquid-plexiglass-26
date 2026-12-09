"""Finite same-host state-to-resource/consumer joins. No automatic private selector claim."""
import gzip,hashlib,json,copy
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-offscreen-state-lineage-v1'
GLASS={'regular','clear','prominent','glass-toggle','glass-segment'}
KINDS=GLASS|{'none','slider','toggle','segment','dropdown'}
PHASES=['initial','background','value','disabled','large','restore']
SDF='glass_background_sdf_no_bleed_lph'
MASK='glass_background_no_bleed_lph'
def req(v,m):
    if not v:raise ValueError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def inspect(row):
    kind=row['kind'];a=row['trace'];b=row['baseline'];ev=row['events'];raw={k:bytes.fromhex(v) for k,v in row['words'].items()}
    req(kind in KINDS and len(a)==len(b)==6,kind+' phases')
    for i,(x,y) in enumerate(zip(a,b)):
        for z in (x,y):
            req(z['phase']==PHASES[i] and not any(z[t] for t in ('visible','key','active')),kind+' window')
            req((z['level'],z['value'],z['on'],z['selection'],z['enabled'],z['large'])==[(.125,.37,True,1,True,False),(.875,.37,True,1,True,False),(.875,.83,False,2,True,False),(.875,.83,False,2,False,False),(.875,.83,False,2,False,True),(.125,.37,True,1,True,False)][i],kind+' stimulus')
        req(x['hashes'][-1]==y['hashes'][-1],kind+' endpoint perturbation')
    req(a[0]['hashes'][-1]==a[-1]['hashes'][-1],kind+' restore')
    req([x['seq'] for x in ev]==list(range(len(ev))) and len({x['thread'] for x in ev})==1,kind+' order')
    target=ev[0]['texture']['id'];enc={};frame=-1;frames=[];snap={};caps={};mip={};last_target=None;out={};commands=set();commits=set();complete=set()
    phases=[dict(programs=set(),glass=[],mipCopies=0,auxiliary=[],sliderHashes=set(),sliderJoins=[]) for _ in PHASES]
    readbacks=0;words=0
    for x in ev:
        e=x['event'];i=x.get('enc');seq=x['seq']
        if e=='frame':frame=x['index'];frames.append(frame)
        elif e=='command':commands.add(x['cb'])
        elif e=='commit':commits.add(x['cb'])
        elif e=='status' and x['status']==4:complete.add(x['cb'])
        elif e in ('render','compute','blit'):enc[i]=dict(attachments=x.get('attachments',[]),p='',program={},tex={},buffers={},ended=False,draws=[])
        elif e=='pipeline':enc[i]['p']=x['label'];enc[i]['program']=x.get('program') or {}
        elif e=='texture':enc[i]['tex'][(x['stage'],x['index'])]=x['texture']['id']
        elif e=='buffer':enc[i]['buffers'][(x['stage'],x['index'])]=(x['buffer'],x['offset'])
        elif e=='offset':
            k=(x['stage'],x['index'])
            if k in enc[i]['buffers']:enc[i]['buffers'][k]=(enc[i]['buffers'][k][0],x['offset'])
        elif e=='end':enc[i]['ended']=True
        elif e=='snapshot':
            s=enc[i];req(s['ended'],kind+' snapshot order')
            data=raw[x['file']];req(len(data)==x['width']*x['height']*8,kind+' byte length')
            tid=x['texture']['id'];label=x['texture']['label'];lev=x['level']
            if x['kind']=='attachment':req(any(t['slot']==x['slot'] and t['texture']['id']==tid for t in s['attachments']),kind+' attachment')
            rec=dict(seq=seq,frame=frame,hash=sha(data),label=label,programs=sorted(set(s['draws'])),size=[x['width'],x['height']],file=x['file'])
            snap[(tid,lev)]=rec
            if tid==target:out[frame]=rec['hash']
            if label=='com.apple.coreanimation.ImageOffscreen' and kind=='slider':phases[frame//3]['sliderHashes'].add(rec['hash'])
            if x['kind']=='compute-destination':
                req(tid in mip,kind+' mip writer absent')
                word=mip[tid]['word'];req(data==word*(len(data)//8),kind+' mip words')
            readbacks+=1;words+=len(data)//2
        elif e in ('draw','indexed'):
            s=enc[i];frag=s['program'].get('fragment','');s['draws'].append(frag)
            dest=next((t['texture']['id'] for t in s['attachments'] if t['slot']==0),None)
            dstlabel=next((t['texture']['label'] for t in s['attachments'] if t['slot']==0),'')
            src=s['tex'].get(('fragment',3))
            if dstlabel=='com.apple.coreanimation.ImageCaptureBackdrop' and src==target:
                req(last_target is not None and last_target<seq and (target,0) in snap,kind+' target source')
                prev=snap[(target,0)];data=raw[prev['file']];word=data[:8]
                req(data==word*(len(data)//8),kind+' source not uniform')
                caps[dest]=dict(seq=seq,word=word,writer=prev['seq'])
            if frag in {SDF,MASK}:
                req(dest==target and src in mip and mip[src]['seq']<seq,kind+' glass source')
                req(all((src,l) in snap and snap[(src,l)]['seq']<seq for l in (0,1)),kind+' mip snapshot')
                phase=phases[frame//3];phase['programs'].add(frag)
                rec=dict(frame=frame,seq=seq,program=frag,mip=src,mipWriter=mip[src]['seq'],mipFrame=mip[src]['frame'])
                # The expected source word derives from the prior independently retained uniform experiment.
                expected=bytes.fromhex('592359235923003c' if a[frame//3]['level']==.125 else 'e939e939e939003c')
                req(mip[src]['word']==expected,kind+' backdrop source word')
                if frag==MASK:
                    aux=s['tex'].get(('fragment',4));r=snap.get((aux,0))
                    req(r is not None and r['seq']<seq and aux!=src,kind+' second source')
                    req('TimgA2Xhfcu_Iscd' in r['programs'] and 'TimgA2Xhfcu_Irsd' in r['programs'],kind+' second writer programs')
                    rec.update(aux=aux,auxWriter=r['seq'],auxHash=r['hash'])
                    phase['auxiliary'].append(rec)
                phase['glass'].append(rec)
            if kind=='slider' and dest==target and (src,0) in snap:
                r=snap[(src,0)]
                if r['label']=='com.apple.coreanimation.ImageOffscreen':
                    req(r['frame']==frame and r['seq']<seq,'slider provider order')
                    phases[frame//3]['sliderJoins'].append(dict(frame=frame,seq=seq,source=src,writer=r['seq'],hash=r['hash']))
            if dest==target:last_target=seq
        elif e=='dispatch' and enc[i]['p'].endswith('variable_blur_copy_base_mip_compute'):
            s=enc[i];src=s['tex'].get(('compute',0));dest=s['tex'].get(('compute',1))
            req(src in caps and caps[src]['seq']<seq,kind+' capture-to-copy')
            mip[dest]=dict(seq=seq,frame=frame,word=caps[src]['word'])
            phases[frame//3]['mipCopies']+=1
    req(frames==list(range(18)) and commands==commits==complete,kind+' completed commands')
    req(readbacks==len(raw),kind+' readback coverage')
    for f,h in out.items():req(h==a[f//3]['hashes'][f%3],kind+' target output')
    if kind in GLASS:
        req([p['programs'] for p in phases]==[{SDF},{SDF},{MASK},{MASK},{SDF,MASK},{SDF}],kind+' selected programs')
        req([p['mipCopies'] for p in phases]==[1,1,0,0,1,1],kind+' mip refresh')
        req(all(p['glass'] for p in phases),kind+' missing draws')
        if kind in ('regular','clear','prominent'):
            req(a[1]['graph']==a[2]['graph'] and a[1]['hashes'][-1]!=a[2]['hashes'][-1],kind+' graph insufficiency discriminator')
    else:req(not any(p['glass'] for p in phases),kind+' unexpected glass')
    if kind=='slider':
        sets=[p['sliderHashes'] for p in phases]
        req(all(len(s)==3 for s in sets) and sets[0]==sets[1] and len(set.intersection(*sets))==1,'slider resource sensitivity')
        req(all(p['sliderJoins'] for p in phases),'slider consumer join')
    for p in phases:
        p['programs']=sorted(p['programs']);p['sliderHashes']=sorted(p['sliderHashes'])
    return dict(kind=kind,phases=phases,readbacks=readbacks,words=words,commands=len(commands),endpointMatches=6,frameMatches=sum(x==y for z,w in zip(a,b) for x,y in zip(z['hashes'],w['hashes'])),settled=sum(z['hashes'][-2]==z['hashes'][-1] for z in a),restored=True)
def main():
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    req(len(rows)==10 and {r['kind'] for r in rows}==KINDS,'coverage')
    out=[inspect(r) for r in rows]
    sample=next(r for r in rows if r['kind']=='regular')
    bad=copy.deepcopy(sample)
    # Break the exact second-source join.
    q=next(x for x in bad['events'] if x['event']=='texture' and x['stage']=='fragment' and x['index']==4)
    q['texture']['id']=999999
    try:inspect(bad)
    except ValueError:pass
    else:raise ValueError('invalid auxiliary provider accepted')
    # At identical button sizes the alternative second-source provider is independent of material style.
    buttons=[r for r in out if r['kind'] in ('regular','clear','prominent')]
    for i in (2,3,4):
        req(len({tuple(sorted({j['auxHash'] for j in r['phases'][i]['auxiliary']})) for r in buttons})==1,'style-independent auxiliary mismatch')
    req({j['auxHash'] for j in buttons[0]['phases'][2]['auxiliary']}=={j['auxHash'] for j in buttons[0]['phases'][3]['auxiliary']},'auxiliary enabled-state mismatch')
    req({j['auxHash'] for j in buttons[0]['phases'][2]['auxiliary']}!={j['auxHash'] for j in buttons[0]['phases'][4]['auxiliary']},'auxiliary size sensitivity')
    allph=[p for r in out for p in r['phases']]
    receipt=dict(cases=10,phases=60,endpointMatches=sum(r['endpointMatches'] for r in out),frameMatches=sum(r['frameMatches'] for r in out),settled=sum(r['settled'] for r in out),restores=sum(r['restored'] for r in out),readbacks=sum(r['readbacks'] for r in out),words=sum(r['words'] for r in out),commands=sum(r['commands'] for r in out),glassDraws=sum(len(p['glass']) for p in allph),auxiliaryJoins=sum(len(p['auxiliary']) for p in allph),mipCopies=sum(p['mipCopies'] for p in allph),sliderJoins=sum(len(p['sliderJoins']) for p in allph),details=out,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in [E/'Transition.swift',E/'observations.json.gz',ROOT/'native/compositor-lineage-v1/Trace.m',ROOT/'native/compositor-lineage-v1/Trace.h']})
    import sys
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    else:req(json.loads(p.read_text())==receipt,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('details','sourceHashes')})
if __name__=='__main__':main()
