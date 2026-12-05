"""Produce exact ordinary-domain reference rows and portable WGSL admissible outputs."""
import argparse,gzip,json,struct
from verify import DATA,refs,inputs,cls
def produce():
    raw=inputs()['ordinary'];rows=list(struct.iter_unpack('<8I',raw))
    p=list(struct.iter_unpack('<40I',gzip.decompress((DATA/'precise-ordinary.bin.gz').read_bytes())))
    f=list(struct.iter_unpack('<40I',gzip.decompress((DATA/'fast-ordinary.bin.gz').read_bytes())))
    selected=[0,1,2,3,5,6,7,8,9,10,11,12,13,14,15,16,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39]
    # Explicit ordinary-domain exact lanes in both physical profiles.
    lines=[];wgsl=[]
    for row,precise,fast in zip(rows,p,f):
        r,_=refs(row)
        assert all(r[i]==precise[i]==fast[i] for i in selected)
        assert r[4]==precise[4] and r[18]==precise[18] and r[19]==precise[19]
        lines.append(' '.join(f'{x:08x}' for x in (*row,*(precise[i] for i in selected),precise[4],precise[18],precise[19])))
        # Exact normal lanes only; portable fma may be fused or unfused.
        wgsl.append([*row[:5],*[r[i] for i in (1,2,3,5,6,7,8,9,11,12,13,14,15,16,37,38)]])
    return ('\n'.join(lines)+'\n').encode(),(json.dumps(wgsl,separators=(',',':'))+'\n').encode()
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--write',action='store_true');args=ap.parse_args()
    for name,raw in zip(('ordinary-replay.tsv','portable-replay.json'),produce()):
        p=DATA/name
        if args.write:p.write_bytes(raw)
        else:assert p.read_bytes()==raw
    print('2048 ordinary physical cases and portable exact arithmetic constraints verified')
if __name__=='__main__':main()
