"""Verify all native readbacks, including explicitly out-of-contract curved-normal counterexamples."""
import collections,gzip,hashlib,json,struct,sys
from pathlib import Path
from replay import E,rows,field,highlight,vibrant,dec,SENT,f
def quad_constant(c):
    t=c['sampled']
    for p in range(128):
        x,y=p%16,p//16
        for q in [y*16+(x^1),(y^1)*16+x]:
            if t[4*p+1:4*p+3]!=t[4*q+1:4*q+3]:return False
    return True
def query(c,i):
    u=list(map(dec,c['uniform']))
    if c['kind']!='highlight':
        return [2,dec(c['color'][3]),u[68],u[69],*map(dec,(c['destination'] if c['kind']=='vibrant' else c['sampled'])[i:i+4]),*map(dec,c['destination'][i:i+4]),*[u[48+4*j+r] for r in range(4) for j in range(5)]]
    p=i//4;x=p%16;y=p//16
    d=field(c,i,1)[0]
    fw=f(abs(field(c,4*(y*16+(x^1)),1)[0]-d)+abs(field(c,4*((y^1)*16+x),1)[0]-d))
    return [3,fw,0,0,*map(dec,c['sampled'][i:i+4]),*u[104:124]]
def run():
    data=list(rows());counts={};res=[];fixture=[];captures=[]
    assert json.loads((E/'cases.json').read_text())==[c for c,_ in data]
    for c,out in data:
        raw=struct.pack('<512H',*out)
        digest=hashlib.sha256(raw).hexdigest()
        captures.append([c['name'],digest])
        if '--write' in sys.argv:
            for d in ('appearance-a','appearance-b'):
                p=E.parents[2].parent/d/(c['name']+'.bin')
                assert p.read_bytes()==raw
        qualified=c['kind']!='highlight' or quad_constant(c)
        part=c['name'].split('-')[0]
        key=f"{c['kind']}/{part}/"+('qualified' if qualified else 'candidate')
        s=counts.setdefault(key,dict(cases=0,words=0,exact=0,nonzero=0,discarded=0));s['cases']+=1
        for i in range(0,512,4):
            w=tuple(out[i:i+4])
            g=tuple(c['sampled'][i:i+4]) if c['kind']=='field' else highlight(c,i) if c['kind']=='highlight' else vibrant(c,i)
            s['words']+=4;s['exact']+=sum(x==y for x,y in zip(w,g));s['nonzero']+=w!=SENT and any(w)
            discard=c['kind']=='highlight' and w==SENT
            s['discarded']+=discard
            if qualified:assert w==g,(c['name'],i,w,g)
            if w!=g:res.append([c['name'],i//4,list(g),list(w)])
            if qualified and c['kind']!='field':
                fixture.append([c['name'],i//4,*query(c,i),int(discard),*([0]*4 if discard else w)])
    lines=''.join('\t'.join(map(str,row))+'\n' for row in fixture)
    r=dict(target='25F80 / Apple M2 / G14G',function='fixed_frag_lph_cph',metallibSliceSHA256='6edb78758148520332f96b403b5e63b09d6a8a577806c2d99e87eafe87c2f502',selectors={'vibrant':{'texture':0,'blend':43},'backdrop':{'texture':0,'blend':42},'highlight':{'texture':66,'blend':62},'field':{'texture':1,'blend':62}},uniformByteOffsets={'matrix':96,'clamp':136,'key':208,'fill':216,'shaping':224,'keyColor':232,'fillColor':240},draws=2*len(data),stats=counts,retainedDuplicateReadbackSHA256=captures,residuals=res,fixtureSHA256=hashlib.sha256(lines.encode()).hexdigest(),scope='Owned offscreen RGBA16Float target. Explicit half matrix and coverage, sample and destination. Key/fill qualifies quad-constant normal and explicitly resolved derivative; varying-normal candidates remain unqualified. No private producer, automatic layer, framebuffer blend or executed ISA proof.')
    if '--write' in sys.argv:
        (E/'runtime.tsv').write_text(lines)
        (E/'runtime-receipt.json').write_text(json.dumps(r,separators=(',',':'))+'\n')
    else:
        assert json.loads((E/'runtime-receipt.json').read_text())==r
        assert (E/'runtime.tsv').read_text()==lines
    print(json.dumps({k:v for k,v in r.items() if k not in ('residuals','retainedDuplicateReadbackSHA256')},indent=2));print('residual words',sum(sum(a!=b for a,b in zip(x[2],x[3])) for x in res))
if __name__=='__main__':run()
