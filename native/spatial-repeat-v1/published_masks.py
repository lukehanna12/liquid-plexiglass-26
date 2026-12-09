#!/usr/bin/env python3
"""Independent audit of already published owned render textures, no restricted archive."""
import collections, gzip, hashlib, io, json, os, pathlib, struct, subprocess, tarfile, tempfile
REV='d5ef29d5258e52c2ab8dc491dad67912a0388995'
URL='https://github.com/lukehanna12/liquid-plexiglass-26.git'
def sha(b):return hashlib.sha256(b).hexdigest()
def mask(a,b,w,h):
    assert len(a)==len(b)==w*h*8
    return {i for i in range(w*h) if a[i*8:i*8+8]!=b[i*8:i*8+8]}
def diff(a,b,w,h):
    m=mask(a,b,w,h)
    lanes=[0]*4
    for i in m:
        for j in range(4):
            p=i*8+j*2
            lanes[j]+=a[p:p+2]!=b[p:p+2]
    box=[min(i%w for i in m),min(i//w for i in m),max(i%w for i in m)+1,max(i//w for i in m)+1] if m else None
    return {'pixels':len(m),'bbox':box,'lanes':lanes,'maskHash':sha(bytes(i in m for i in range(w*h)))}
def align_events(events):
    # Compare only semantic ordered snapshot signatures; object ids are local to a run.
    enc={}; frame=-1; out=[]
    for e in events:
        k=e['event'];eid=e.get('enc')
        if k=='frame': frame=e['index']
        elif k in ('render','compute','blit'): enc[eid]={'kind':k,'labels':[]}
        elif k=='pipeline': enc[eid]['labels'].append(e.get('label',''))
        elif k=='snapshot':
            t=e['texture'];s=enc[eid]
            out.append(( (frame,s['kind'],tuple(s['labels']),e['level'],e['width'],e['height'],t['id']==1),e))
    return out
def snapshot_comparison(a,b,read_a,read_b):
    aa=align_events(a);bb=align_events(b)
    if [x[0] for x in aa]!=[x[0] for x in bb]:return {'sameSignature':False,'lengths':[len(aa),len(bb)]}
    n=0; first=None;changed=collections.Counter()
    for (s,x),(_,y) in zip(aa,bb):
        av=read_a(x);bv=read_b(y)
        if av!=bv:
            changed[str(s[0])+'/'+s[1]]+=1
            if first is None:first={'frame':s[0],'kind':s[1],'labels':list(s[2]),'level':s[3],'dims':list(s[4:6]),'target':s[6],'diff':diff(av,bv,s[4],s[5])}
        else:n+=1
    return {'sameSignature':True,'exactSnapshots':n,'changedSnapshots':dict(changed),'firstDifference':first}
def run(repo):
    e=repo/'evidence/qualification/native-compositor-lineage-v1'
    receipt=json.loads((e/'texture-word-receipt.json').read_text())
    cases=json.loads((e/'cases.json').read_text())
    desc=json.loads((e/'descriptor-receipt.json').read_text())
    d20=[];m20={}
    for c,tr,dr in zip(cases,receipt['scenes'],desc['scenes']):
        n=c['name'];assert tr['case']==dr['case']==n
        gp=e/(n+'-descriptors.json.gz');ip=e/(n+'-texture-index.json');rp=e/(n+'-texture-words.bin.gz')
        assert sha(gp.read_bytes())==dr['sha256'] and sha(ip.read_bytes())==tr['indexSHA256'] and sha(rp.read_bytes())==tr['archiveSHA256']
        data=json.loads(gzip.decompress(gp.read_bytes()));idx=json.loads(ip.read_text());raw=gzip.decompress(rp.read_bytes())
        def read(h):
            o,k=idx[h];b=raw[o:o+k];assert sha(b)==h;return b
        for h in idx:read(h)
        w,h=160*c['density'],112*c['density']
        a,b=data['snap'],data['repeat']
        aa,bb=read(a['final']),read(b['final'])
        if c['density']==1:m20[n]=mask(aa,bb,w,h)
        d20.append({'name':n,'final':diff(aa,bb,w,h),'firstPopulated':diff(read(a['frames'][1]),read(b['frames'][1]),w,h),'withinRun':[diff(read(x['frames'][1]),read(x['frames'][2]),w,h)['pixels'] for x in (a,b)],'snapshots':snapshot_comparison(a['events'],b['events'],lambda x:read(a['snapshots'][x['file']]),lambda x:read(b['snapshots'][x['file']]))})
    e=repo/'evidence/qualification/native-output-producer-v1'
    man=json.loads((e/'manifest.json').read_text());d31=[];m31={}
    files={}
    for name,hsh in man['archives'].items():
        if not name.startswith('mounted-'):continue
        raw=(e/name).read_bytes();assert sha(raw)==hsh
        with tarfile.open(fileobj=io.BytesIO(raw),mode='r:gz') as t:
            for f in t.getmembers():
                if not f.isfile():continue
                p=f.name.removeprefix('./')
                # Manifest contains raw member paths, with hashes.
                b=t.extractfile(f).read(); entry=man['files'][p]
                expected=entry if isinstance(entry,str) else entry.get('sha256')
                assert sha(b)==expected,(p,entry)
                files[p]=b
    names=sorted({p.split('/')[2] for p in files if p.startswith('mounted/run1/') and p.endswith('/final.bin')})
    for n in names:
        p,q='mounted/run1/'+n+'/','mounted/run2/'+n+'/'
        a,b=files[p+'final.bin'],files[q+'final.bin']
        w,h=160,112
        assert len(a)==len(b)==w*h*8
        m31[n]=mask(a,b,w,h)
        d31.append({'name':n,'final':diff(a,b,w,h),'firstPopulated':diff(files[p+'frame-1.bin'],files[q+'frame-1.bin'],w,h),'withinRun':[diff(files[s+'frame-1.bin'],files[s+'frame-2.bin'],w,h)['pixels'] for s in (p,q)],'snapshots':snapshot_comparison(json.loads(files[p+'events.json']),json.loads(files[q+'events.json']),lambda x:files[p+x['file']],lambda x:files[q+x['file']])})
    overlap=[]
    for n,a in m20.items():
        if len(a)!=4480:continue
        for k,b in m31.items():
            if len(b)!=4480:continue
            overlap.append({'pass20':n,'pass31b':k,'intersection':len(a&b),'equal':a==b})
    return {'revision':REV,'pass20':d20,'pass31b':d31,'equalCountMaskOverlap':overlap}
