"""Correct the independently discovered label/word mismatch in the earlier controls.
Keep every original record unchanged; new draws explicitly bind raw 206 = 1.
"""
import gzip,json,pathlib,struct,sys
from cases import build_cases,source
import spatial as sp
import isolated as iso
import holding as hold
D=sp.D.parent/'wide'
def cases():
    rows=[]
    for family,cs in [('constant',build_cases()),('spatial',sp.cases()),('isolated',iso.cases()),('holding',hold.cases())]:
        for c in cs:
            name=c['name'].removeprefix('spatial-')
            if name.split('-')[2]!='1':continue
            b=bytearray.fromhex(c['uniform'])
            # Prior 206 was zero for both labels; set actual wide selector.
            assert struct.unpack_from('<e',b,48+206)[0]==0
            struct.pack_into('<e',b,48+206,1)
            # Normalize negative inactive holding word only in new controls.
            if struct.unpack_from('<e',b,48+194)[0]<0:struct.pack_into('<e',b,48+194,0)
            rows.append(dict(c,name=family+'-'+c['name'],uniform=b.hex(),sourceFiles=[family+'-'+f for f in c['sourceFiles']],family=family))
    return rows
def tex(c):
    return [source(c['seed'])] if c['family']=='constant' else [sp.texture(c['seed'],l) for l in range(4)]
def build():
    cs=cases()
    for c in cs:
        for file,b in zip(c['sourceFiles'],tex(c)):(D/file).write_bytes(b)
    (D/'cases.json').write_text(json.dumps(cs,indent=2)+'\n')
def capture(a,b):
    rows=[]
    for c in cases():
        x,y=[(pathlib.Path(p)/(c['name']+'.bin')).read_bytes() for p in (a,b)]
        assert len(x)==2048 and x==y,c['name']
        rows.append(dict(name=c['name'],first=x.hex(),repeat=y.hex()))
    (D/'readbacks.json.gz').write_bytes(gzip.compress(json.dumps(rows,separators=(',',':')).encode(),mtime=0))
if __name__=='__main__':
    if '--build' in sys.argv:build()
    elif '--capture' in sys.argv:capture(*sys.argv[-2:])
