#!/usr/bin/env python3
"""Audit published descriptor-only traces; never inspect private buffer contents."""
import collections,gzip,hashlib,io,json,pathlib,struct,subprocess,tarfile,tempfile
REV='d5ef29d5258e52c2ab8dc491dad67912a0388995'
URL='https://github.com/lukehanna12/liquid-plexiglass-26.git'
def sha(b):return hashlib.sha256(b).hexdigest()
def pixelmask(a,b,w,h):
    assert len(a)==len(b)==w*h*8
    return bytes(a[i:i+8]!=b[i:i+8] for i in range(0,len(a),8))
def diff(a,b,w,h):
    m=pixelmask(a,b,w,h);p=[i for i,x in enumerate(m) if x]
    return dict(pixels=len(p),bbox=[min(i%w for i in p),min(i//w for i in p),max(i%w for i in p)+1,max(i//w for i in p)+1] if p else None,maskHash=sha(m),lanes=[sum(a[i*8+j*2:i*8+j*2+2]!=b[i*8+j*2:i*8+j*2+2] for i in p) for j in range(4)])
def capture(events,read):
    # Exact resource identity only inside a run, levels separate. Do not treat missing observations as equality.
    frame=-1;enc={};last={};out=[];by_frame=collections.Counter()
    for e in events:
        k=e['event'];eid=e.get('enc')
        if k=='frame':frame=e['index']
        elif k in ('render','compute','blit'):
            ats=e.get('attachments',[]);s=enc[eid]=dict(kind=k,labels=[],draws=[],bind={},samplers={},buffers={},atts=ats,frame=frame,ordinal=by_frame[frame],viewport=None,scissor=None)
            by_frame[frame]+=1
            s['inputTarget']=None
            if ats:
                a=ats[0];t=a['texture'];s['inputTarget']=last.get((t['id'],a['level']))
        elif k=='pipeline':
            s=enc[eid];s['label']=e['label'];s['program']=e.get('program');s['labels'].append(e['label'])
        elif k=='texture':enc[eid]['bind'][(e['stage'],e['index'])]=e['texture']
        elif k=='sampler':enc[eid]['samplers'][(e['stage'],e['index'])]=e.get('descriptor')
        elif k in ('buffer','offset','bytes'):
            # Metadata, never bytes. Deliberately no claims of equality of actual contents.
            s=enc[eid];slot=(e['stage'],e['index'])
            s['buffers'][slot]={x:e[x] for x in ('length','offset') if x in e}
        elif k in ('viewport','scissor'):enc[eid][k]=e['rect']
        elif k in ('draw','indexed','dispatch'):
            s=enc[eid];d={x:e[x] for x in ('event','primitive','start','count','indexType','instances','grid','group') if x in e}
            tex={}
            for slot,t in s['bind'].items():
                if not t.get('id'):continue
                tex[str(slot)]=dict(desc=[t.get(x) for x in ('format','width','height','levels','type','samples')],levels=[last.get((t['id'],l)) for l in range(t['levels'])])
            s['draws'].append(dict(draw=d,label=s.get('label'),program=s.get('program'),viewport=s['viewport'],scissor=s['scissor'],samplers=sorted((str(x),v) for x,v in s['samplers'].items()),textures=tex))
        elif k=='snapshot':
            s=enc[eid];t=e['texture'];b=read(e);key=(frame,s['kind'],s['ordinal'],e['slot'],e['level'],e['width'],e['height'],t['id']==1)
            # Include exact event shape + draw counts but not label, which is a possible differing factor.
            out.append((key,e,s,b))
            last[(t['id'],e['level'])]=dict(frame=frame,seq=e['seq'],sha=sha(b))
    return out
def compare(a,b,ra,rb):
    aa=capture(a,ra);bb=capture(b,rb)
    keys=lambda x:[(v[0], [d['draw'] for d in v[2]['draws']]) for v in x]
    if keys(aa)!=keys(bb):
        # Cannot claim same-stage alignment if ordinal or draw count changed.
        return dict(aligned=False,lengths=[len(aa),len(bb)],firstKeyMismatch=next((i for i,(x,y) in enumerate(zip(keys(aa),keys(bb))) if x!=y),None))
    first=next((i for i,(x,y) in enumerate(zip(aa,bb)) if x[3]!=y[3]),None)
    if first is None:return dict(aligned=True,first=None,exact=len(aa))
    a,b=aa[first],bb[first];s,t=a[2],b[2]
    p=dict(frame=a[0][0],kind=a[0][1],ordinal=a[0][2],slot=a[0][3],level=a[0][4],target=a[0][7],diff=diff(a[3],b[3],a[0][5],a[0][6]))
    ds=[]
    for x,y in zip(s['draws'],t['draws']):
        z=dict(label=[x['label'],y['label']],programEqual=x['program']==y['program'],samplersEqual=x['samplers']==y['samplers'],scissorEqual=x['scissor']==y['scissor'],viewportEqual=x['viewport']==y['viewport'])
        slots=[]
        for k in sorted(set(x['textures'])|set(y['textures'])):
            u,v=x['textures'].get(k),y['textures'].get(k)
            if u is None or v is None:slots.append(dict(slot=k,status='binding mismatch'));continue
            pairs=list(zip(u['levels'],v['levels']))
            slots.append(dict(slot=k,descriptorEqual=u['desc']==v['desc'],status=['unobserved' if m is None or n is None else 'same' if m['sha']==n['sha'] else 'different' for m,n in pairs],frames=[[m['frame'] if m else None,n['frame'] if n else None] for m,n in pairs]))
        z['textures']=slots;ds.append(z)
    u,v=s['inputTarget'],t['inputTarget']
    p['priorTarget']='unobserved' if u is None or v is None else 'same' if u['sha']==v['sha'] else 'different'
    p['draws']=ds;p['exactEarlier']=first
    return dict(aligned=True,first=p)
def run(repo):
    e=repo/'evidence/qualification/native-compositor-lineage-v1';cases=json.loads((e/'cases.json').read_text());results=[]
    dr=json.loads((e/'descriptor-receipt.json').read_text());tr=json.loads((e/'texture-word-receipt.json').read_text())
    for c,d,t in zip(cases,dr['scenes'],tr['scenes']):
        n=c['name'];p=e/(n+'-descriptors.json.gz');i=e/(n+'-texture-index.json');r=e/(n+'-texture-words.bin.gz')
        assert sha(p.read_bytes())==d['sha256'] and sha(i.read_bytes())==t['indexSHA256'] and sha(r.read_bytes())==t['archiveSHA256']
        j=json.loads(gzip.decompress(p.read_bytes()));idx=json.loads(i.read_text());raw=gzip.decompress(r.read_bytes())
        def rd(h):
            o,k=idx[h];b=raw[o:o+k];assert sha(b)==h;return b
        a,b=j['snap'],j['repeat'];res=compare(a['events'],b['events'],lambda x:rd(a['snapshots'][x['file']]),lambda x:rd(b['snapshots'][x['file']]))
        results.append(dict(corpus='20',case=n,comparison=res))
    e=repo/'evidence/qualification/native-output-producer-v1';m=json.loads((e/'manifest.json').read_text());files={}
    for n,h in m['archives'].items():
        if not n.startswith('mounted-'):continue
        b=(e/n).read_bytes();assert sha(b)==h
        with tarfile.open(fileobj=io.BytesIO(b),mode='r:gz') as t:
            for f in t.getmembers():
                if not f.isfile():continue
                k=f.name.removeprefix('./');v=t.extractfile(f).read();d=m['files'][k];assert sha(v)==(d if isinstance(d,str) else d['sha256']);files[k]=v
    names=sorted({p.split('/')[2] for p in files if p.startswith('mounted/run1/') and p.endswith('/final.bin')})
    for n in names:
        a,b='mounted/run1/'+n+'/','mounted/run2/'+n+'/'
        results.append(dict(corpus='31B',case=n,comparison=compare(json.loads(files[a+'events.json']),json.loads(files[b+'events.json']),lambda x:files[a+x['file']],lambda x:files[b+x['file']])))
    return results
