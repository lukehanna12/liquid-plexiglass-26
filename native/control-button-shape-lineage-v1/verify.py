"""Held-out five-size button radius law: native resource equality, not provider object identity."""
import gzip,json,hashlib,importlib.util,copy
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/control-button-shape-lineage-v1'
P=ROOT/'native/control-writer-shape-lineage-v1/verify.py'
spec=importlib.util.spec_from_file_location('writer',P);v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v)
req=v.req;sha=v.sha
def main():
    rows=json.loads(gzip.decompress((E/'observations.json.gz').read_bytes()))
    req(len(rows)==30 and len({x['case'] for x in rows})==30,'coverage')
    out={}
    for row in rows:
        name=row['case'];a,b,c=[row[k] for k in ('a','b','baseline')]
        ra,rb,rc=[x['result.json'] for x in (a,b,c)]
        req(ra['hashes']==rb['hashes']==rc['hashes'] and len(ra['hashes'])==10,name+' baseline')
        req(a['after.json']==b['after.json']==c['after.json'],name+' graph')
        for z in (ra,rb,rc):
            req(not any(z[k] for k in ('active','key','visible')),name+' hidden')
            req({k:z[k] for k in ('kind','title','role','sizeIndex','expectedHeight','observedSize','radius','requestedSize')}=={k:ra[k] for k in ('kind','title','role','sizeIndex','expectedHeight','observedSize','radius','requestedSize')},name+' operands')
        x,y=v.inspect(a,name),v.inspect(b,name)
        req(v.summary(x)==v.summary(y),name+' repeated texture and topology')
        out[name]=dict(result={k:ra[k] for k in ('kind','title','role','sizeIndex','expectedHeight','observedSize','radius','requestedSize')},a=x,b=y)
    pairs=[]
    for i in range(15):
        a,b=out[f'{i:02d}-control'],out[f'{i:02d}-shape'];r,s=a['result'],b['result']
        k=i//3;rad=[4,5,6,14,18][k];ht=[13,20,24,28,36][k]
        req(r['sizeIndex']==s['sizeIndex']==k and r['expectedHeight']==s['expectedHeight']==ht and r['observedSize'][1]==ht,'size')
        req(r['kind']==['regular','clear','prominent'][i%3] and s['kind']=='rect' and r['title']==s['title']==['X','Provider','Provider lineage'][(k+i%3)%3],'style/title')
        req(r['role']==0 and s['role']==1 and s['radius']==min(rad,r['observedSize'][0]/2),'predeclared radius')
        req(s['requestedSize']==r['observedSize'] and s['observedSize']==r['observedSize'],'size operand')
        x,y=a['a']['aux'][0],b['a']['aux'][0]
        req(a['a']['layerBounds']==b['a']['layerBounds'] and x['dimensions']==y['dimensions'] and x['hash']==y['hash'],'exact native shape resource equivalence')
        req([(d['fragment'],d['count']) for d in x['draws']]==[(d['fragment'],d['count']) for d in y['draws']],'draw topology')
        req((x['scissor']!=y['scissor'])==(i==1),'retained scissor difference')
        pairs.append(dict(sizeIndex=k,height=ht,style=r['kind'],title=r['title'],bounds=r['observedSize'],radius=s['radius'],texture=a['a']['aux'][0]['dimensions'],hash=a['a']['aux'][0]['hash'],controlScissor=x['scissor'],shapeScissor=y['scissor']))
    receipt=dict(pairs=15,scissorDifferences=1,cases=30,frameHashMatches=300,auxiliaryResources=60,consumerJoins=sum(len(r[k]['joins']) for r in out.values() for k in ('a','b')),pairsDetail=pairs,details=out,sourceHashes={str(p.relative_to(ROOT)):sha(p.read_bytes()) for p in [E/'ButtonPairs.swift',E/'observations.json.gz',P,ROOT/'native/compositor-lineage-v1/Trace.m',ROOT/'native/compositor-lineage-v1/Trace.h']})
    import sys
    p=E/'receipt.json'
    if '--record' in sys.argv:p.write_text(json.dumps(receipt,sort_keys=True,indent=2)+'\n')
    else:req(json.loads(p.read_text())==receipt,'receipt drift')
    print({k:v for k,v in receipt.items() if k not in ('details','pairsDetail','sourceHashes')})
if __name__=='__main__':main()
