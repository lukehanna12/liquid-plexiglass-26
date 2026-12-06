"""Only fresh descriptor-probe owned RGBA16Float texture readbacks.
No CPU buffer or inline uniform contents. Content-addressed deduplication
retains actual stored words and final frame bytes across all four modes."""
import gzip,hashlib,json,sys,collections,struct
from pathlib import Path
from verify_descriptors import E,ROOT,CASES
def sha(b):return hashlib.sha256(b).hexdigest()
def run():
 seen={};report=[]
 for c in CASES:
  name=c['name'];p=E/(name+'-descriptors.json.gz')
  data=json.loads(gzip.decompress(p.read_bytes()))
  rawpath=E/(name+'-texture-words.bin.gz')
  indexpath=E/(name+'-texture-index.json')
  wanted={}
  for m,a in data.items():
   n=160*112*c['density']**2*8
   for i,h in enumerate(a['frames']):wanted[m,f'frame-{i}.bin']=(h,n)
   for e in a.get('events',[]):
    if e['event']=='snapshot':
     assert e['texture']['format']==115
     wanted[m,e['file']]=(a['snapshots'][e['file']],e['width']*e['height']*8)
  if '--record' in sys.argv:
   chunks=[];index={};cursor=0
   for (m,f),(h,n) in sorted(wanted.items()):
    b=(ROOT.parent/('descriptor-'+m)/name/f).read_bytes()
    assert len(b)==n and sha(b)==h
    if h not in index:
     index[h]=[cursor,n];cursor+=n;chunks.append(b)
   rawpath.write_bytes(gzip.compress(b''.join(chunks),compresslevel=6,mtime=0))
   indexpath.write_text(json.dumps(index,sort_keys=True,separators=(',',':'))+'\n')
  index=json.loads(indexpath.read_text());raw=gzip.decompress(rawpath.read_bytes())
  assert set(index)=={h for h,n in wanted.values()}
  cursor=0
  for h,(o,n) in sorted(index.items(),key=lambda x:x[1][0]):
   assert o==cursor and sha(raw[o:o+n])==h
   cursor+=n
  assert cursor==len(raw)
  for h,n in wanted.values():assert index[h][1]==n
  report.append(dict(case=name,archiveSHA256=sha(rawpath.read_bytes()),indexSHA256=sha(indexpath.read_bytes()),uniqueWords=len(raw)//2,referencedWords=sum(n//2 for h,n in wanted.values()),uniqueReadbacks=len(index)))
 r=dict(cases=len(CASES),uniqueWords=sum(x['uniqueWords'] for x in report),referencedWords=sum(x['referencedWords'] for x in report),scenes=report,scope='Raw RGBA16Float texture readbacks only, from fresh descriptor-only probe; no arbitrary shared buffer contents.')
 p=E/'texture-word-receipt.json'
 if '--record' in sys.argv:p.write_text(json.dumps(r,indent=2)+'\n')
 else:assert json.loads(p.read_text())==r
 print({k:v for k,v in r.items() if k!='scenes'})
if __name__=='__main__':run()
