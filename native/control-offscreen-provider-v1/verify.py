"""Verify finite hidden-owned CARenderer texture-resource lineage, not active-display or private producer equivalence."""
import gzip, hashlib, json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-offscreen-provider-v1'
GLASS={'regular','clear','prominent','glass-toggle','glass-segment'}
KINDS=GLASS|{'none','slider','toggle','segment','dropdown'}
def require(v,msg):
    if not v: raise ValueError(msg)
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
def inspect(row):
    name=row['case'];kind,level=name.rsplit('-',1);tr=row['trace'];base=row['baseline']
    require(kind in KINDS and level in {'0.125','0.875'},name)
    for run in (tr,base):
        r=run['result.json']
        require(not any(r[k] for k in ('active','key','visible')),name+' window state')
        require(r['kind']==kind and str(r['level'])==level,name+' stimulus')
        require(len(r['hashes'])==3 and r['hashes'][0]==hashlib.sha256(bytes.fromhex('5535')*(240*112*4)).hexdigest() and r['hashes'][0]!=r['hashes'][1]==r['hashes'][2],name+' warmup and settle')
    require(tr['result.json']==base['result.json'],name+' trace perturbation')
    for stage in ('before.json','after.json'):
        require(tr[stage]==base[stage],name+' graph perturbation')
    filters=[f for l in tr['after.json'] for f in l['filters'] if f['type']=='glassBackground']
    require(len(filters)==int(kind in GLASS),name+' graph')
    ev=tr['events.json'];require([x['seq'] for x in ev]==list(range(len(ev))),name+' sequence')
    require(len({x['thread'] for x in ev})==1,name+' thread')
    target=ev[0]['texture']['id'];require(ev[0]['event']=='target' and ev[0]['texture']['label']=='owned-hidden-control',name+' target')
    enc={};frame=-1;captures={};mips={};last_target=None;glass=[];draws=0;commands=set();commits=set();complete=set();warmups=[]
    for e in ev:
        typ=e['event'];i=e.get('enc');seq=e['seq']
        if typ=='frame':frame=e['index'];warmups.append(frame)
        elif typ=='command':commands.add(e['cb'])
        elif typ=='commit':commits.add(e['cb'])
        elif typ=='status' and e['status']==4:complete.add(e['cb'])
        elif typ in ('render','compute','blit'):
            enc[i]=dict(kind=typ,cb=e['cb'],attachments=e.get('attachments',[]),pipeline='',program={},tex={},buffer={})
        elif typ=='pipeline':
            enc[i]['pipeline']=e['label'];enc[i]['program']=e.get('program') or {}
        elif typ=='texture':enc[i]['tex'][(e['stage'],e['index'])]=e['texture']
        elif typ=='buffer':enc[i]['buffer'][(e['stage'],e['index'])]=(e['buffer'],e['offset'])
        elif typ=='offset':
            key=(e['stage'],e['index'])
            if key in enc[i]['buffer']:enc[i]['buffer'][key]=(enc[i]['buffer'][key][0],e['offset'])
        elif typ in ('draw','indexed'):
            draws+=1;s=enc[i];frag=s['program'].get('fragment','')
            att=next((a['texture'] for a in s['attachments'] if a['slot']==0),{})
            dest=att.get('id');src=s['tex'].get(('fragment',3),{}).get('id')
            if att.get('label')=='com.apple.coreanimation.ImageCaptureBackdrop' and src==target:
                require(last_target is not None and last_target<seq,name+' capture lacks upstream target writer')
                captures[dest]=dict(seq=seq,frame=frame,targetWriter=last_target,cb=s['cb'])
            if frag.startswith('glass_background_sdf_'):
                require(src in mips and mips[src]['seq']<seq and dest==target,name+' glass source/target')
                mip=mips[src];cap=captures[mip['capture']]
                require(cap['seq']<mip['seq']<seq,name+' order')
                require(('fragment',1) in s['buffer'],name+' missing bound fragment buffer')
                glass.append(dict(frame=frame,seq=seq,fragment=frag,source=src,capture=mip['capture'],captureSeq=cap['seq'],copySeq=mip['seq'],targetWriter=cap['targetWriter'],binding=list(s['buffer'][('fragment',1)])))
            if dest==target:last_target=seq
        elif typ=='dispatch':
            s=enc[i]
            if s['pipeline'].endswith('variable_blur_copy_base_mip_compute'):
                a=s['tex'].get(('compute',0),{}).get('id');b=s['tex'].get(('compute',1),{}).get('id')
                require(a in captures and captures[a]['seq']<seq,name+' mip copy source')
                mips[b]=dict(seq=seq,capture=a)
    require(warmups==[0,1,2] and commands==commits==complete,name+' command completion')
    require(bool(glass)==(kind in GLASS),name+' glass draw control')
    if glass: require({g['frame'] for g in glass}=={1,2},name+' repeated glass frame')
    return dict(case=name,draws=draws,glassDraws=glass,captures=len(captures),mipCopies=len(mips),commands=len(commands),finalHash=tr['result.json']['hashes'][-1])
def main():
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    require({r['case'] for r in rows}=={k+'-'+v for k in KINDS for v in ('0.125','0.875')},'case coverage')
    out=[inspect(r) for r in rows]
    # Negative controls: break the provider-to-draw link, mutate target state,
    # or change the uninstrumented receipt. Each must be rejected.
    import copy
    sample=next(r for r in rows if r['case']=='regular-0.125')
    for kind in ('source','window','baseline'):
        bad=copy.deepcopy(sample)
        if kind=='source':
            events=bad['trace']['events.json']
            i=next(i for i,e in enumerate(events) if e['event']=='pipeline' and (e.get('program') or {}).get('fragment','').startswith('glass_background_sdf_'))
            binding=next(e for e in events[i+1:] if e['event']=='texture' and e['stage']=='fragment' and e['index']==3)
            binding['texture']['id']=999999
        elif kind=='window':bad['trace']['result.json']['visible']=True
        else:bad['baseline']['result.json']['hashes'][2]='0'*64
        try:inspect(bad)
        except ValueError:pass
        else:raise ValueError('negative control accepted: '+kind)
    for k in KINDS:
        a,b=[r for r in out if r['case'].rsplit('-',1)[0]==k]
        require(a['finalHash']!=b['finalHash'],k+' stimulus sensitivity')
    for r in out:
        k,v=r['case'].rsplit('-',1)
        if k!='none':require(r['finalHash']!=next(x['finalHash'] for x in out if x['case']=='none-'+v),k+' control removal negative')
    receipt=dict(cases=len(out),glassCases=sum(bool(r['glassDraws']) for r in out),draws=sum(r['draws'] for r in out),glassDraws=sum(len(r['glassDraws']) for r in out),captures=sum(r['captures'] for r in out),mipCopies=sum(r['mipCopies'] for r in out),commands=sum(r['commands'] for r in out),exactTraceBaselineHashes=60,sourceHashes={str(p.relative_to(ROOT)):digest(p) for p in (E/'Probe.swift',E/'observations.json.gz',ROOT/'native/compositor-lineage-v1/Trace.m',ROOT/'native/compositor-lineage-v1/Trace.h')},casesDetail=out)
    path=E/'receipt.json'
    import sys
    if '--record' in sys.argv:path.write_text(json.dumps(receipt,indent=2,sort_keys=True)+'\n')
    else:require(json.loads(path.read_text())==receipt,'receipt drift')
    print(json.dumps({k:v for k,v in receipt.items() if k!='casesDetail'},sort_keys=True))
if __name__=='__main__':main()
