"""Finite native control-to-explicit-shape resource equivalences, not private operand identity."""
import gzip,json,hashlib,copy
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-writer-shape-lineage-v1'
SDF='glass_background_sdf_no_bleed_lph';MASK='glass_background_no_bleed_lph'
SC='TimgA2Xhfcu_Iscd';RC='TimgA2Xhfcu_Irsd'
def req(v,m):
    if not v:raise ValueError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def inspect(run,name):
    r=run['result.json'];g=run['after.json'];ev=run['events'];raw={k:bytes.fromhex(v) for k,v in run['words'].items()}
    req(not any(r[k] for k in ('active','key','visible')) and r['requested']==[i*.5 for i in range(10)],name+' state/clock')
    req(run['before.json']==g,name+' layer graph')
    layers=[x for x in g if any(f['type']=='glassBackground' for f in x['filters'])]
    req(len(layers)==int(r['kind']!='none'),name+' layer count')
    req([x['seq'] for x in ev]==list(range(len(ev))) and len({x['thread'] for x in ev})==1,name+' order')
    target=ev[0]['texture']['id'];enc={};frame=-1;frames=[];writers={};aux=[];joins=[];commands=set();commits=set();complete=set()
    for e in ev:
        t=e['event'];i=e.get('enc');seq=e['seq']
        if t=='frame':frame=e['index'];frames.append(frame)
        elif t=='command':commands.add(e['cb'])
        elif t=='commit':commits.add(e['cb'])
        elif t=='status' and e['status']==4:complete.add(e['cb'])
        elif t=='render':
            a=e['attachments'];enc[i]=dict(attachments=a,draws=[],tex={},scissor=None,p=None,buffer={},viewport=None,ended=False)
        elif t in ('compute','blit'):enc[i]=dict(attachments=[],draws=[],tex={},scissor=None,p=None,buffer={},viewport=None,ended=False)
        elif t=='pipeline':enc[i]['p']=e.get('program') or {}
        elif t=='scissor':enc[i]['scissor']=e['rect']
        elif t=='viewport':enc[i]['viewport']=e['rect']
        elif t=='texture':enc[i]['tex'][(e['stage'],e['index'])]=e['texture']['id']
        elif t=='buffer':enc[i]['buffer'][(e['stage'],e['index'])]=(e['buffer'],e['offset'])
        elif t=='offset':
            k=(e['stage'],e['index'])
            if k in enc[i]['buffer']:enc[i]['buffer'][k]=(enc[i]['buffer'][k][0],e['offset'])
        elif t in ('draw','indexed'):
            s=enc[i];p=s['p'] or {};frag=p.get('fragment','')
            a=next((a['texture'] for a in s['attachments'] if a['slot']==0),{});dest=a.get('id')
            if frag in (SC,RC):
                req(t=='indexed' and not s['tex'] and p['vertex']=='VfxU10Xh',name+' no sampled inputs')
                req(p['color'][0]['blend']==False and p['color'][0]['writeMask']==15,name+' writer overwrite')
                req(('fragment',1) in s['buffer'] and ('vertex',1) in s['buffer'],name+' writer bindings')
                s['draws'].append(dict(fragment=frag,count=e['count'],seq=seq,fragmentBinding=list(s['buffer'][('fragment',1)]),vertexBinding=list(s['buffer'][('vertex',1)])))
            if frag==MASK:
                tid=s['tex'].get(('fragment',4));req(dest==target and tid in writers and writers[tid]['seq']<seq,name+' auxiliary join')
                joins.append(dict(frame=frame,seq=seq,resource=tid,writer=writers[tid]['seq']))
        elif t=='end':enc[i]['ended']=True
        elif t=='snapshot' and e['file'] in raw:
            s=enc[i];req(s['ended'] and s['draws'],name+' writer end')
            req(any(a['slot']==0 and a['texture']['id']==e['texture']['id'] and a['store']==1 for a in s['attachments']),name+' resource identity')
            data=raw[e['file']];req(len(data)==e['width']*e['height']*8,name+' size')
            tid=e['texture']['id'];req(tid not in writers,name+' unique writer')
            x=dict(frame=frame,seq=seq,id=tid,dimensions=[e['width'],e['height']],hash=sha(data),scissor=s['scissor'],viewport=s['viewport'],draws=s['draws'])
            writers[tid]=x;aux.append(x)
    req(frames==list(range(10)) and commands==commits==complete,name+' completed')
    req(len(aux)==len(raw)==int(bool(layers)),name+' auxiliary coverage')
    if layers:
        req(len(joins)>0 and {j['resource'] for j in joins}==set(writers),name+' consumer coverage')
        req(aux[0]['frame']==4 and {j['frame'] for j in joins}==set(range(4,10)),name+' clock domain')
    else:req(not joins,name+' no-control negative')
    return dict(layerBounds=layers[0]['bounds'] if layers else None,cornerRadius=layers[0]['cornerRadius'] if layers else None,aux=aux,joins=joins,commands=len(commands))
def summary(r):
    a=r['aux'];return [(x['dimensions'],x['hash'],x['scissor'],[(d['fragment'],d['count']) for d in x['draws']]) for x in a]
def main():
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    req(len(rows)==18 and len({x['case'] for x in rows})==18,'case count')
    out=[]
    for row in rows:
        name=row['case'];a,b,c=[row[k] for k in ('a','b','baseline')]
        ra,rb,rc=[x['result.json'] for x in (a,b,c)]
        req(ra['hashes']==rb['hashes']==rc['hashes'] and len(ra['hashes'])==10,name+' independent baseline')
        req(a['after.json']==b['after.json']==c['after.json'],name+' graph perturbation')
        for z in (ra,rb,rc):req(not any(z[k] for k in ('active','key','visible')),name+' hidden')
        x,y=inspect(a,name),inspect(b,name)
        req(summary(x)==summary(y),name+' repeated resource contents and topology')
        out.append(dict(case=name,requested=ra['requestedSize'],radius=ra['radius'],a=x,b=y,frameHashes=ra['hashes']))
    o={r['case']:r for r in out}
    def match(a,b):
        x,y=o[a]['a'],o[b]['a'];req(x['layerBounds']==y['layerBounds'] and summary(x)==summary(y),a+' exact shape join')
    match('00-button','12-rect');match('01-button','09-capsule');match('04-toggle','06-capsule')
    req(o['00-button']['a']['aux'][0]['hash']!=o['07-capsule']['a']['aux'][0]['hash'],'regular capsule negative')
    req(o['13-rect']['a']['aux'][0]['hash']==o['07-capsule']['a']['aux'][0]['hash'],'radius12 capsule')
    for k in ('10-rect','11-rect','12-rect','13-rect'):
        req(o[k]['a']['cornerRadius']==0 and o[k]['a']['layerBounds']==[74.5,24],k+' public graph insufficient')
    req(len({o[k]['a']['aux'][0]['hash'] for k in ('10-rect','11-rect','12-rect','13-rect')})==4,'radius intervention')
    topology=[[(d['fragment'],d['count']) for d in r['a']['aux'][0]['draws']] for r in out if r['a']['aux']]
    req(topology.count([(SC,24),(RC,30)])==16 and topology.count([(SC,6)])==1,'geometry topology')
    # A corrupted recorded consumer texture identity cannot pass.
    bad=copy.deepcopy(rows[0]['a']);event=next(e for e in bad['events'] if e['event']=='texture' and e['stage']=='fragment' and e['index']==4);event['texture']['id']=999999
    try:inspect(bad,'negative')
    except ValueError:pass
    else:raise ValueError('corrupted consumer accepted')
    receipt=dict(cases=18,independentFrameHashMatches=180,shapeMatches=3,auxiliaryResources=34,consumerJoins=sum(len(r[k]['joins']) for r in out for k in ('a','b')),twoDrawCases=16,oneDrawCases=1,details=out,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in [E/'WriterSweep.swift',E/'observations.json.gz',ROOT/'native/compositor-lineage-v1/Trace.m',ROOT/'native/compositor-lineage-v1/Trace.h']})
    import sys
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    else:req(json.loads(p.read_text())==receipt,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('details','sourceHashes')})
if __name__=='__main__':main()
