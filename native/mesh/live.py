"""Recapture the actual native mesh witnesses in fresh owned public processes."""
import argparse,json,pathlib,tempfile
from capture import capture
from verify import E
def main():
    p=argparse.ArgumentParser();p.add_argument('--full',action='store_true');a=p.parse_args()
    ids=None if a.full else [0,4,10,13,17,19,22,24]
    want=[json.loads(l) for l in (E/'mesh.jsonl').read_text().splitlines()]
    want=[r for r in want if ids is None or r['id'] in ids]
    with tempfile.TemporaryDirectory(prefix='lp26-mesh-live-') as t:
        out=pathlib.Path(t)/'capture.jsonl';capture(out,ids)
        got=[json.loads(l) for l in out.read_text().splitlines()]
        assert got==want,[(a['id'],a['repeat']) for a,b in zip(got,want) if a!=b]
    print('Exact native mesh recapture:',len(want),'processes')
if __name__=='__main__':main()
