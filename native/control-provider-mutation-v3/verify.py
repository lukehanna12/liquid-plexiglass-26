"""Owned hidden mutation arms: program and resource lineage, including adverse timing."""
import gzip,json,runpy,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-provider-mutation-v3'
old=runpy.run_path(str(ROOT/'native/control-offscreen-clock-provider-v1/verify.py'))
req,sha=old['req'],old['sha'];SDF,MASK=old['SDF'],old['MASK']
def inspect(name,r):
    a=r['result.json'];g=r['graphs.json'];n=len(a['hashes'])
    req(n==32 and len(g)==n and not any(a[k] for k in ('active','key','visible')),'owned hidden 32 frames')
    req(r['before.json']==g[0] and len(a['requested'])==len(a['actual'])==n,'graph/clock records')
    req(a['hashes'][0]==sha(bytes.fromhex('5535')*(240*112*4)),'sentinel')
    req(all(abs((v-a['actual'][0])-(r-a['requested'][0]))<2e-9 for v,r in zip(a['actual'],a['requested'])),'actual clock')
    if 'events.json' not in r:return None
    p,j=old['inspect_events'](r['events.json'],n)
    req(all(not s or len(s)==1 for s in p),'one provider per drawn frame')
    draw=[i for i,s in enumerate(p) if s]
    seq=''.join('.' if not s else 'M' if MASK in s else 'S' for s in p)
    req(draw==[i for i in range(1,n) if a['force'][i]],'actual drawn frames')
    at=a['mutateAt'];arm=a['arm'];kind=a['kind']
    geom=[[(x['class'],x['bounds']) for x in q if x['class']=='CASDFElementLayer'] for q in g]
    # Distinguish exact graph changes from meaningful geometry changes.
    shape=[tuple(tuple(round(v,9) for v in x[1]) for x in q) for q in geom]
    changes=[i for i in range(1,n) if shape[i]!=shape[i-1]]
    if arm=='size':req(changes==[at,at+8],'width intervention')
    else:req(not changes,'no meaningful shape dimension change')
    frames={};frame=-1
    for x in r['events.json']:
        if x['event']=='frame':frame=x['index']
        frames[x['seq']]=frame
    writes=sorted({frames[x['writer']] for x in j})
    # Directly test both discovery arms and prospective clock/invalidation arms.
    if name.startswith('mutation/'):
        if arm=='size':
            expected=('.SSSSSSSMMMMSSSS'+'M'*16) if at==3 else ('.SSSSS'+'M'*7+'SSSS'+'M'*4+'SSSS'+'M'*7)
            req(seq==expected,'discovery size provider sequence')
            req(at+8 in writes and (at==3 or at in writes),'first changed draw can write auxiliary before fallback')
        else:
            req(seq=='.SSSSS'+'M'*26 and writes==[6],'nongeometric arm')
    else:
        case=name.split('/')[1]
        if arm=='translation' and kind=='glass-segment':
            req(seq==(''.join('.' if i==0 or not a['force'][i] else 'S' if i<6 else 'M' for i in range(n)) if '-sparse-' in case else '.SSSSSSSSSS'+'M'*21 if '-slow-' in case else '.SSSSS'+'M'*26),'segment translation adverse')
            req(writes==[11,12,20] if '-slow-' in case else writes==[6,12,20],'segment rewrite without reset')
        elif '-freeze-' in case:
            req(seq=='.SSSSS'+'M'*7+'S'*19 and writes==[6,12],'frozen reset')
        elif '-jump-' in case:
            req(seq=='.SSSSS'+'M'*15+'S'*11 and writes==[6,12,20],'eligible next draw suppresses fallback')
        elif '-slow-' in case:
            req(seq=='.'+'S'*10+'MM'+'S'*17+'MM','slow redraw reset')
            req(writes[0:2]==[11,12] and writes[-1]==30 if arm=='size' else writes[0:2]==[11,12],'slow writer lineage')
        elif '-sparse-' in case:
            req(seq==''.join('.' if i==0 or not a['force'][i] else 'S' if i<6 else 'M' for i in range(n)) and writes==[6,12,20],'sparse eligible draws')
        else:raise ValueError('unknown held-out arm')
    return dict(sequence=seq,shapeChanges=changes,graphChanges=[i for i in range(1,n) if g[i]!=g[i-1]],writerFrames=writes,auxiliaryJoins=len(j))
def main():
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    req(len(rows)==160,'run coverage')
    results={};pairedFrames=0;adverse={}
    for name,r in rows.items():
        z=inspect(name,r)
        if z is not None:results[name]=z
        if name.endswith('-baseline'):
            t=rows[name[:-9]+'-trace'];a=r['result.json'];b=t['result.json']
            for key in ('kind','scheme','arm','mutateAt','level','requested','force'):
                req(a[key]==b[key],'pair operands')
            n=sum(x==y for x,y in zip(a['hashes'],b['hashes']));pairedFrames+=n
            if n!=32:adverse[name]=n
    req(len(results)==80 and len(adverse)==2 and all('glass-toggle-selection' in k for k in adverse),'adverse dynamic pair coverage')
    req(all(k.startswith('mutation/') for k in adverse),'holdout nonperturbation')
    paths=[*sorted(E.glob('*.swift')),E/'observations.json.gz',ROOT/'native/compositor-lineage-v1/Trace.m',ROOT/'native/compositor-lineage-v1/Trace.h',ROOT/'native/control-offscreen-clock-provider-v1/verify.py',Path(__file__).resolve()]
    receipt=dict(runs=len(rows),traces=len(results),frameRecords=32*len(rows),pairedFrames=80*32,exactPairFrames=pairedFrames,adversePairs=adverse,holdoutPairs=40,auxiliaryJoins=sum(v['auxiliaryJoins'] for v in results.values()),results=results,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in paths})
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,indent=2,sort_keys=True)+'\n')
    else:req(json.loads(p.read_text())==receipt,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('results','sourceHashes')})
if __name__=='__main__':main()
