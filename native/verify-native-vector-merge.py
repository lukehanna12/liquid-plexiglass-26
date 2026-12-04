"""Replay the direct native generic vector merge batch independently of either runtime."""
import hashlib
import importlib.util
import json
import sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'evidence/qualification/native-vector-merge'
spec=importlib.util.spec_from_file_location('spring_batch',ROOT/'native/verify-native-spring-batch.py')
base=importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
def main():
    d=json.loads((P/'receipt.json').read_text())
    assert d['target']=='25F80 / Apple M2'
    assert hashlib.sha256((P/'VectorMerge.swift').read_bytes()).hexdigest()==d['sourceSHA256']
    counts,fixture=base.replay(d)
    assert dict(counts)=={'contexts':432,'nativeSamples':5509,'matchedSamples':5509,'float-merge':2700,'merges':864,'pair-merge':2809},counts
    if '--generate' in sys.argv:(P/'replay.tsv').write_text(fixture)
    else:assert (P/'replay.tsv').read_text()==fixture
    print(json.dumps(dict(counts),sort_keys=True))
if __name__=='__main__':main()
