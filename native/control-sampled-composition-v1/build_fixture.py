"""Generate a compact temporary Rust replay fixture from source-hashed native evidence."""
from pathlib import Path
import gzip,json,struct,sys,hashlib
ROOT=Path(__file__).resolve().parents[2]
def read(p):return json.loads(gzip.decompress((ROOT/p).read_bytes()))
def pack(fmt,*v):return struct.pack('<'+fmt,*v)
def main(dest):
    prev=read('evidence/qualification/control-sampled-mip-foreground-v1/observations.json.gz')
    states={r['kind']:r for r in read('evidence/qualification/control-offscreen-state-lineage-v1/observations.json.gz')}
    comp=read('evidence/qualification/control-sampled-composition-v1/observations.json.gz')
    geoms={}
    for r in prev['cases']:
        c=r['case'];o=c['origin'];sha=o['sha256']
        if sha in geoms:continue
        state=states[o['kind']];e=next(e for e in state['events'] if e['seq']==o['seq'])
        assert e['file']==o['file'] and e['texture']['id']==o['id']
        b=bytes.fromhex(state['words'][o['file']]);assert hashlib.sha256(b).hexdigest()==sha==c['geometryHash']
        uv=bytes.fromhex(prev['coordinates'][sha]['uva']);assert uv==bytes.fromhex(prev['coordinates'][sha]['uvb'])
        geoms[sha]=(c['width'],c['height'],b,uv)
    keys=list(geoms);srcs=list(prev['sources']);names=[r['case']['name'] for r in prev['cases']]
    with open(dest,'wb') as out:
        out.write(b'LPSAMP01'+pack('4I',len(keys),len(srcs),len(names),len(comp)))
        for k in keys:
            w,h,b,uv=geoms[k];out.write(pack('2I',w,h)+b+uv)
        for k in srcs:
            levels=prev['sources'][k];out.write(pack('I',len(levels)))
            for i,words in enumerate(levels):
                w=h=32>>i;assert len(words)==w*h*4;out.write(pack('2I',w,h)+pack('H'*len(words),*words))
        for r in prev['cases']:
            c=r['case'];raw=bytes.fromhex(r['a']);assert raw==bytes.fromhex(r['b'])
            out.write(pack('5I',keys.index(c['geometryHash']),srcs.index(c['sourceKey']),int(c['foreground']),int(c['bleed']),len(c['uniform'])))
            out.write(pack('f',c['edr'])+bytes(c['uniform'])+raw)
        for r in comp:
            raw=bytes.fromhex(r['a']);assert raw==bytes.fromhex(r['b'])
            out.write(pack('3I',names.index(r['original']),int(r['name'][-1]),r['width']*r['height'])+raw)
if __name__=='__main__':main(sys.argv[1])
