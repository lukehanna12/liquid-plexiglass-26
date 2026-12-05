"""Repeat the owned target primitive experiment and check retained bytes."""
import gzip,json,pathlib,tempfile
from capture import run
from verify import DATA
with tempfile.TemporaryDirectory(prefix='lp26-gpu-numeric-') as tmp:
    d=pathlib.Path(tmp);run(d)
    got=json.loads((d/'capture.json').read_text());want=json.loads((DATA/'capture.json').read_text())
    assert got==want, 'Target compiler identity or measured words changed'
    for r in got['runs']:
        p,b,i=r['profile'],r['batch'],r['repeat']
        expected=(DATA/'narrow.bin').read_bytes() if b=='narrow' else gzip.decompress((DATA/f'{p}-{b}.bin.gz').read_bytes())
        assert (d/f'{p}-{b}-{i}.bin').read_bytes()==expected
    print('All 16 physical Metal runs and compiled AIR/metallib hashes reproduced exactly')
