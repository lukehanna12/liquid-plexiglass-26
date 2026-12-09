"""Replay repeat-discrepancy diagnostics, not independent native frame prediction."""
import gzip,hashlib,json,sys,pathlib
import published_masks,published_joins
ROOT=pathlib.Path(__file__).resolve().parents[2]
E=ROOT/'evidence/qualification/native-spatial-repeat-v1'
def sha(b):return hashlib.sha256(b).hexdigest()
def load(p):return json.loads(p.read_text())
def write(p,d):p.write_text(json.dumps(d,sort_keys=True,indent=2)+'\n')
def verify():
    masks=published_masks.run(ROOT)
    joins=published_joins.run(ROOT)
    historical=dict(masks=masks,joins=joins)
    if '--record-published' in sys.argv:write(E/'published-replay.json',historical)
    else:assert load(E/'published-replay.json')==historical
    c=load(E/'centered-observation.json')
    z=(E/'centered-words.bin.gz').read_bytes();i=(E/'centered-index.json').read_bytes()
    assert sha(z)==c['rawArchiveSHA256'] and sha(i)==c['indexSHA256']
    assert sha((pathlib.Path(__file__).parent/'Owned.swift').read_bytes())==c['probeSHA256']
    assert sha((pathlib.Path(__file__).parent/'capture.py').read_bytes())==c['runnerSHA256']
    raw=gzip.decompress(z);idx=json.loads(i);cursor=0
    for h,(o,n) in sorted(idx.items(),key=lambda x:x[1][0]):
        assert o==cursor and n==160*112*8 and sha(raw[o:o+n])==h
        cursor+=n
    assert cursor==len(raw)
    def read(h):
        o,n=idx[h];return raw[o:o+n]
    def compare(a,b):return published_masks.diff(a,b,160,112)
    used=set();pairs=populated=exact=popExact=0
    for row in c['cases']:
        a,b=[[read(h) for h in hs] for hs in row['hashes']]
        used.update(row['hashes'][0]+row['hashes'][1])
        assert len(a)==len(b)==5
        assert row['firstNonzero']==[next((i for i,x in enumerate(v) if any(x)),None) for v in (a,b)]
        assert row['repeat']==[compare(x,y) for x,y in zip(a,b)]
        assert row['within']==[[compare(v[i-1],v[i])['pixels'] for i in range(1,5)] for v in (a,b)]
        pairs+=5;exact+=sum(x==y for x,y in zip(a,b))
        for j,(x,y) in enumerate(zip(a,b)):
            if j>=max(row['firstNonzero']):populated+=1;popExact+=x==y
    assert set(idx)==used
    overlap=masks['equalCountMaskOverlap']
    assert len(overlap)==9 and all(x['equal'] and x['intersection']==4480 for x in overlap)
    rows=[r for r in joins if r['corpus']=='31B' and r['case'].endswith('g0')]
    assert len(rows)==9
    for row in rows:
        p=row['comparison']['first']
        assert p['frame']==1 and p['target'] and p['diff']['pixels']==4480 and p['priorTarget']=='same'
        assert all(d['programEqual'] and d['samplersEqual'] and d['scissorEqual'] and d['viewportEqual'] for d in p['draws'])
    summary=dict(publishedPairs=len(joins),sharedMaskPairs=len(overlap),centeredCases=len(c['cases']),centeredPairs=pairs,centeredExactPairs=exact,centeredPopulatedPairs=populated,centeredExactPopulatedPairs=popExact,centeredExactPopulatedWords=popExact*160*112*4,scope='Observed stored attachments only. Most recent observed snapshot equality is not proof of unobserved writes or actual private operands. No status promotion.')
    if '--record-published' in sys.argv:write(E/'receipt.json',summary)
    else:assert load(E/'receipt.json')==summary
    print(json.dumps(summary,sort_keys=True))
if __name__=='__main__':verify()
