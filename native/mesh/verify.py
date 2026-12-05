"""Retained causal mesh witnesses and independent rational/ordered-cell replay."""
import argparse,collections,hashlib,json,math,pathlib,struct,sys
from fractions import Fraction
from cases import cases
ROOT=pathlib.Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-sdf-mesh-v1'
sys.path.insert(0,str(ROOT/'native/numeric'))
from exact import unpack,pack
def sha(b):return hashlib.sha256(b).hexdigest()
def values(fmt,s):return struct.unpack('<'+fmt,bytes.fromhex(s))
def words(fmt,*x):return struct.pack('<'+fmt,*x).hex()
def f(x):return struct.unpack('<f',struct.pack('<f',x))[0]
def rounded(x):return struct.unpack('<f',struct.pack('<I',pack(x,32)))[0]
def rows():
    return [json.loads(l) for l in (E/'mesh.jsonl').read_text().splitlines()]
def replay(r):
    g=r['grid'];n=g['count']
    assert not r['backend'] and g['surface'] and n in (4,6)
    xs=values(f'{n}d',g['x']);ys=values(f'{n}d',g['y'])
    sx=values(f'{n}f',g['sdfX']);sy=values(f'{n}f',g['sdfY'])
    inp=[(x,y,0.,1.) for y in ys for x in xs]
    assert words(f'{n*n*4}d',*(x for p in inp for x in p))==g['positionInput']
    if g['transformFlags']==0:
        tx,ty=values('2d',g['translation'])
        p=[(x+tx,y+ty,z,w) for x,y,z,w in inp]
    else:
        p=list(struct.iter_unpack('<4d',bytes.fromhex(g['transformedDouble'])))
    assert len(p)==n*n and all(math.isfinite(v) for q in p for v in q)
    recip=values('2f',g['uvOperands']['reciprocal']);origin=values('2f',g['uvOperands']['negativeOrigin']);scale,=values('f',g['uvOperands']['scale'])
    assert g['scaleArg']==g['uvOperands']['scale']
    vertices=[]
    for i,q in enumerate(p):
        v=list(map(f,q))
        uv=[rounded(Fraction(rounded(Fraction(v[k])*Fraction(scale)+Fraction(origin[k])))*Fraction(recip[k])) for k in (0,1)]
        vertices.append(words('8f',*v,sx[i%n],sy[i//n],*uv))
    assert vertices==g['vertices']
    # Independent explicit cell-coordinate description from ordered tables;
    # rotation preserves the actual diagonal orientation.
    groups=([(1,1),(1,3),(3,3),(3,1)],[(0,2),(4,2),(2,0),(2,4),(0,0),(0,1),(1,0),(0,4),(0,3),(1,4),(4,4),(4,3),(3,4),(4,0),(4,1),(3,0)],[(2,2),(1,2),(3,2),(2,1),(2,3)]) if n==6 else ([(1,1)],[(0,0),(0,2,1),(2,2),(2,0,1),(0,1),(1,0),(1,2),(2,1)])
    assert len(groups)==len(r['draws'])
    mode=values('12f',r['prefix'])[2]
    assert mode==4
    modes=[mode,-mode,0.] if n==6 else [mode,-mode]
    seen=set();draws=[]
    for cells,d,m in zip(groups,r['draws'],modes):
        assert d['prefix']==r['prefix'][:16]+words('f',m)+r['prefix'][24:]
        q=[]
        for y,x,*rotate in cells:
            assert (y,x) not in seen;seen.add((y,x))
            quad=[y*n+x,y*n+x+1,(y+1)*n+x+1,(y+1)*n+x]
            k=rotate[0] if rotate else 0
            q.extend(quad[k:]+quad[:k])
        assert words(f'{len(q)}H',*q)==d['source'] and d['count']==len(q) and d['vertexCount']==n*n
        expanded=[]
        for a,b,c,z in zip(q[::4],q[1::4],q[2::4],q[3::4]):
            expanded.append({'quad':words('4H',a,b,c,z),'count':6,'indices':words('6H',a,b,c,c,z,a)})
        assert d['expanded']==expanded
        draws.append({'quads':q,'indices':[v for e in expanded for v in values('6H',e['indices'])],'prefix':d['prefix']})
    assert seen=={(y,x) for y in range(n-1) for x in range(n-1)}
    return dict(n=n,x=xs,y=ys,sdfX=sx,sdfY=sy,positions=p,reciprocal=recip,negativeOrigin=origin,scale=scale,vertices=vertices,draws=draws,route='split-shifted' if n==6 else 'whole-shifted')
def compute():
    c=collections.Counter();out=[];prior=collections.Counter()
    old=[r for line in (ROOT/'evidence/qualification/native-prefix-v1/public.jsonl').read_text().splitlines() for r in json.loads(line)['trace']['rows']]
    rs=rows();assert len(rs)==2*len(list(cases()))
    for i,(group,inp) in enumerate(cases()):
        a,b=rs[2*i:2*i+2]
        assert all(r['id']==i and r['group']==group and r['input']==inp and r['repeat']==j for j,r in enumerate((a,b)))
        # Preserve mismatches as explicitly unresolved, never select favorable repeats.
        c['processes']+=2;c['pairs']+=1
        if a['trace']!=b['trace'] or a['model']!=b['model']:
            c['repeat_mismatch_pairs']+=1
            print('repeat mismatch',i,file=sys.stderr)
            continue
        c['identical_pairs']+=1
        for j,r in enumerate(a['trace']['rows']):
            if r['grid'] is None:
                c['no_grid_invocations']+=2;continue
            q=replay(r);c['invocations']+=2;c[q['route']]+=2
            c['vertex_records']+=2*q['n']**2;c['vertex_words']+=2*q['n']**2*8
            c['quad_words']+=2*sum(len(d['quads']) for d in q['draws']);c['expanded_index_words']+=2*sum(len(d['indices']) for d in q['draws'])
            c['draws']+=2*len(q['draws'])
            if not a['group']=='prior':c['heldout_invocations']+=2
            if any(p[0]!=q['positions'][0][0] and p[1]!=q['positions'][0][1] for p in q['positions'][:q['n']]):c['nonaxis_row_invocations']+=2
            g=r['grid']
            if any(z['initialPrefix']==r['prefix'] and all(z['grid'][0][k]==g[k] for k in ['x','y','sdfX','sdfY','count']) for z in old):c['pass08_exact_grid_prefix_joins']+=2
            out.append(dict(case=i,invocation=j,**q))
        c['incomplete_invocations']+=2*len(a['trace'].get('incompleteInvocations',[]))
    return c,out
def main():
    c,out=compute()
    srcs=['native/mesh/'+p for p in ['trace.py','capture.py','cases.py','PublicMesh.swift','verify.py']]
    raw=(json.dumps(out,separators=(',',':'),allow_nan=False)+'\n').encode()
    # TSV uses exact little-endian words for independent Rust without JSON deps.
    t=[]
    for q in out:
        n=q['n'];t.append(' '.join([str(n),words(f'{n}d',*q['x']),words(f'{n}d',*q['y']),words(f'{n}f',*q['sdfX']),words(f'{n}f',*q['sdfY']),words(f'{n*n*4}d',*(v for p in q['positions'] for v in p)),words('2f',*q['reciprocal']),words('2f',*q['negativeOrigin']),words('f',q['scale']),''.join(q['vertices']),';'.join(words(f'{len(d["quads"])}H',*d['quads'])+','+words(f'{len(d["indices"])}H',*d['indices']) for d in q['draws'])]))
    tsv=('\n'.join(t)+'\n').encode()
    bodies={'grid':(324,'79496899e2eabc3e8093f0a5da399801527e84cacfff20f438d08397a615827e'),'quad':(464,'7f47ea492d1c9d19dcf3d248b48d5f7847c58e121898a38f765e09c913ba8535'),'transform':(156,'5fa459e64b6156c2a1330d1530c6631eaac0b97113ceac4b6d13139c38624867'),'indices':(128,'26dd7c35cfebcdaee59eed5d331eb4c54d6aef1bdcfde8c9e46c3d894036d546')}
    for n,(size,h) in bodies.items():
        b=(E/(n+'.bin')).read_bytes();assert len(b)==size and sha(b)==h
    receipt={'schema':'lp26-native-sdf-mesh-v1','target':'25F80 / Apple M2 / G14G','counts':dict(c),'bodies':{k:list(v) for k,v in bodies.items()},'capture_sha256':sha((E/'mesh.jsonl').read_bytes()),'replay_sha256':sha(raw),'tsv_sha256':sha(tsv),'sources':{p:sha((ROOT/p).read_bytes()) for p in srcs},'scope':'Local shifted public mode 4, resolved transformed points and UV operands; written CPU vertex lanes and helper indices only, not complete native draw submission or shader semantics.'}
    if '--write' in sys.argv:
        (E/'receipt.json').write_text(json.dumps(receipt,indent=2)+'\n');(E/'replay.json').write_bytes(raw);(E/'replay.tsv').write_bytes(tsv)
    else:
        assert receipt==json.loads((E/'receipt.json').read_text()) and raw==(E/'replay.json').read_bytes() and tsv==(E/'replay.tsv').read_bytes()
    print(json.dumps(receipt))
if __name__=='__main__':main()
